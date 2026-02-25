import { useEffect, useState, useCallback } from 'react';
import { GraduationCap, Plus, Pencil, Trash2, ChevronDown, ChevronRight, BookOpen } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Modal } from '../components/Modal';
import { EmptyState } from '../components/EmptyState';
import { PageSkeleton } from '../components/LoadingSkeleton';
import type { Course, Assignment, AssignmentStatus } from '../types';

const GRADE_COLORS: Record<string, string> = {
  'A+': 'text-emerald-300', 'A': 'text-emerald-400', 'A-': 'text-emerald-500',
  'B+': 'text-blue-300',    'B': 'text-blue-400',    'B-': 'text-blue-500',
  'C+': 'text-amber-300',   'C': 'text-amber-400',   'C-': 'text-amber-500',
  'D':  'text-orange-400',  'F': 'text-red-400',
  'IP': 'text-slate-400',   'W': 'text-slate-500',
};

const GRADE_POINTS: Record<string, number> = {
  'A+': 4.0, 'A': 4.0, 'A-': 3.7,
  'B+': 3.3, 'B': 3.0, 'B-': 2.7,
  'C+': 2.3, 'C': 2.0, 'C-': 1.7,
  'D+': 1.3, 'D': 1.0, 'F': 0.0,
};

function calcWeightedGrade(assignments: Assignment[]): number | null {
  const graded = assignments.filter(a => a.score !== null && a.maxScore > 0);
  if (graded.length === 0) return null;
  const totalWeight = graded.reduce((s, a) => s + a.weight, 0);
  if (totalWeight === 0) return null;
  const weighted = graded.reduce((s, a) => s + ((a.score! / a.maxScore) * 100 * a.weight), 0);
  return weighted / totalWeight;
}

function calcGPA(courses: Course[]): number | null {
  const graded = courses.filter(c => GRADE_POINTS[c.grade] !== undefined);
  if (graded.length === 0) return null;
  const totalCredits = graded.reduce((s, c) => s + c.credits, 0);
  if (totalCredits === 0) return null;
  const weighted = graded.reduce((s, c) => s + (GRADE_POINTS[c.grade] * c.credits), 0);
  return Math.round((weighted / totalCredits) * 100) / 100;
}

const EMPTY_COURSE: Omit<Course, 'id'> = {
  name: '', instructor: '', credits: 3, semester: 'Fall', year: new Date().getFullYear(),
  grade: 'IP', assignments: [], notes: '',
};

export default function Courses() {
  const { githubService } = useAuth();
  const { addToast } = useToast();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [courseModal, setCourseModal] = useState(false);
  const [editCourse, setEditCourse] = useState<Course | null>(null);
  const [courseForm, setCourseForm] = useState({ ...EMPTY_COURSE });
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [assignModal, setAssignModal] = useState<string | null>(null);
  const [assignForm, setAssignForm] = useState({
    name: '', weight: 20, score: '', maxScore: 100, dueDate: '', status: 'pending' as AssignmentStatus,
  });

  useEffect(() => {
    if (!githubService) return;
    githubService.readFile('courses').then(setCourses).finally(() => setLoading(false));
  }, [githubService]);

  const gpa = calcGPA(courses);

  const saveCourse = useCallback(async () => {
    if (!githubService || !courseForm.name.trim()) return;
    setSaving(true);
    try {
      let updated: Course[];
      if (editCourse) {
        updated = courses.map(c => c.id === editCourse.id ? { ...editCourse, ...courseForm } : c);
      } else {
        updated = [...courses, { ...courseForm, id: crypto.randomUUID() }];
      }
      await githubService.writeFile('courses', updated);
      setCourses(updated);
      setCourseModal(false);
      addToast(editCourse ? 'Course updated' : 'Course added', 'success');
    } catch {
      addToast('Failed to save', 'error');
    } finally {
      setSaving(false);
    }
  }, [githubService, courseForm, editCourse, courses, addToast]);

  async function deleteCourse(id: string) {
    if (!githubService || !confirm('Delete this course?')) return;
    const updated = courses.filter(c => c.id !== id);
    await githubService.writeFile('courses', updated).catch(() => null);
    setCourses(updated);
    addToast('Course deleted', 'success');
  }

  async function saveAssignment(courseId: string) {
    if (!githubService || !assignForm.name.trim()) return;
    const score = assignForm.score === '' ? null : Number(assignForm.score);
    const newAssign: Assignment = {
      id: crypto.randomUUID(),
      name: assignForm.name,
      weight: assignForm.weight,
      score,
      maxScore: assignForm.maxScore,
      dueDate: assignForm.dueDate,
      status: assignForm.status,
    };
    const updated = courses.map(c =>
      c.id === courseId ? { ...c, assignments: [...c.assignments, newAssign] } : c
    );
    await githubService.writeFile('courses', updated).catch(() => null);
    setCourses(updated);
    setAssignModal(null);
    setAssignForm({ name: '', weight: 20, score: '', maxScore: 100, dueDate: '', status: 'pending' });
    addToast('Assignment added', 'success');
  }

  async function deleteAssignment(courseId: string, assignId: string) {
    if (!githubService) return;
    const updated = courses.map(c =>
      c.id === courseId ? { ...c, assignments: c.assignments.filter(a => a.id !== assignId) } : c
    );
    await githubService.writeFile('courses', updated).catch(() => null);
    setCourses(updated);
  }

  if (loading) return <PageSkeleton />;

  const semesterGroups = [...new Set(courses.map(c => `${c.semester} ${c.year}`))].sort().reverse();

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="section-header">
        <div>
          <h1 className="page-title">Courses</h1>
          {gpa !== null && (
            <p className="text-sm text-slate-500 mt-0.5">Cumulative GPA: <span className="text-indigo-400 font-semibold">{gpa.toFixed(2)}</span></p>
          )}
        </div>
        <button onClick={() => { setEditCourse(null); setCourseForm({ ...EMPTY_COURSE }); setCourseModal(true); }} className="btn-primary">
          <Plus className="w-4 h-4" /> Add Course
        </button>
      </div>

      {courses.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="No courses yet"
          description="Track your courses, assignments, and grades."
          action={{ label: 'Add a course', onClick: () => setCourseModal(true) }}
        />
      ) : (
        semesterGroups.map(sem => {
          const semCourses = courses.filter(c => `${c.semester} ${c.year}` === sem);
          return (
            <div key={sem}>
              <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wide mb-3">{sem}</h2>
              <div className="space-y-3">
                {semCourses.map(course => {
                  const isExp = expanded.has(course.id);
                  const gradePct = calcWeightedGrade(course.assignments);
                  return (
                    <div key={course.id} className="card overflow-hidden">
                      {/* Course header */}
                      <div
                        className="flex items-center gap-4 p-4 cursor-pointer hover:bg-slate-700/20 transition-colors"
                        onClick={() => setExpanded(prev => { const s = new Set(prev); s.has(course.id) ? s.delete(course.id) : s.add(course.id); return s; })}
                      >
                        <button className="text-slate-500">
                          {isExp ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                        </button>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-3">
                            <h3 className="text-sm font-semibold text-slate-200">{course.name}</h3>
                            <span className={`text-sm font-bold ${GRADE_COLORS[course.grade] ?? 'text-slate-400'}`}>{course.grade}</span>
                          </div>
                          <p className="text-xs text-slate-500">{course.instructor} · {course.credits} credits</p>
                        </div>
                        {gradePct !== null && (
                          <div className="text-right">
                            <p className="text-sm font-semibold text-slate-200">{gradePct.toFixed(1)}%</p>
                            <p className="text-xs text-slate-500">Weighted avg</p>
                          </div>
                        )}
                        <div className="flex gap-1" onClick={e => e.stopPropagation()}>
                          <button onClick={() => { setEditCourse(course); setCourseForm({ ...course }); setCourseModal(true); }} className="btn-ghost p-1.5">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => deleteCourse(course.id)} className="btn-ghost p-1.5 hover:text-red-400">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Assignments */}
                      {isExp && (
                        <div className="border-t border-slate-700 px-4 pb-4 pt-3">
                          <div className="flex items-center justify-between mb-3">
                            <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Assignments</h4>
                            <button
                              onClick={() => { setAssignModal(course.id); setAssignForm({ name: '', weight: 20, score: '', maxScore: 100, dueDate: '', status: 'pending' }); }}
                              className="btn-ghost text-xs py-1 px-2"
                            >
                              <Plus className="w-3 h-3" /> Add
                            </button>
                          </div>

                          {course.assignments.length === 0 ? (
                            <p className="text-xs text-slate-600 py-2">No assignments yet</p>
                          ) : (
                            <div className="space-y-2">
                              {course.assignments.map(assign => {
                                const pct = assign.score !== null ? (assign.score / assign.maxScore * 100).toFixed(1) : null;
                                const isPassing = assign.score !== null && assign.score / assign.maxScore >= 0.6;
                                return (
                                  <div key={assign.id} className="flex items-center gap-3 p-2.5 bg-slate-900/40 rounded-lg">
                                    <BookOpen className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
                                    <div className="flex-1 min-w-0">
                                      <p className="text-sm text-slate-300 truncate">{assign.name}</p>
                                      <p className="text-xs text-slate-500">Weight: {assign.weight}% · Due: {assign.dueDate || 'N/A'}</p>
                                    </div>
                                    <div className="text-right">
                                      {pct !== null ? (
                                        <>
                                          <p className={`text-sm font-semibold ${isPassing ? 'text-emerald-400' : 'text-red-400'}`}>{pct}%</p>
                                          <p className="text-xs text-slate-500">{assign.score}/{assign.maxScore}</p>
                                        </>
                                      ) : (
                                        <span className="badge bg-slate-700 text-slate-400">{assign.status}</span>
                                      )}
                                    </div>
                                    <button onClick={() => deleteAssignment(course.id, assign.id)} className="text-slate-600 hover:text-red-400">
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {course.notes && (
                            <div className="mt-3 p-3 bg-slate-900/30 rounded-lg">
                              <p className="text-xs text-slate-400 font-medium mb-1">Notes</p>
                              <p className="text-xs text-slate-500">{course.notes}</p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })
      )}

      {/* Course Modal */}
      <Modal isOpen={courseModal} onClose={() => setCourseModal(false)} title={editCourse ? 'Edit Course' : 'Add Course'}>
        <div className="space-y-4">
          <div>
            <label className="label">Course Name *</label>
            <input className="input" value={courseForm.name} onChange={e => setCourseForm(f => ({ ...f, name: e.target.value }))} placeholder="Advanced Macroeconomics" />
          </div>
          <div>
            <label className="label">Instructor</label>
            <input className="input" value={courseForm.instructor} onChange={e => setCourseForm(f => ({ ...f, instructor: e.target.value }))} />
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="label">Credits</label>
              <input type="number" className="input" value={courseForm.credits} onChange={e => setCourseForm(f => ({ ...f, credits: Number(e.target.value) }))} />
            </div>
            <div>
              <label className="label">Semester</label>
              <select className="input" value={courseForm.semester} onChange={e => setCourseForm(f => ({ ...f, semester: e.target.value }))}>
                {['Fall', 'Spring', 'Summer', 'Winter'].map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Year</label>
              <input type="number" className="input" value={courseForm.year} onChange={e => setCourseForm(f => ({ ...f, year: Number(e.target.value) }))} />
            </div>
          </div>
          <div>
            <label className="label">Grade</label>
            <select className="input" value={courseForm.grade} onChange={e => setCourseForm(f => ({ ...f, grade: e.target.value }))}>
              {['IP', 'A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D', 'F', 'W'].map(g => <option key={g}>{g}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Notes</label>
            <textarea className="input resize-none" rows={2} value={courseForm.notes} onChange={e => setCourseForm(f => ({ ...f, notes: e.target.value }))} />
          </div>
          <div className="flex gap-3 pt-2">
            <button onClick={() => setCourseModal(false)} className="btn-secondary flex-1">Cancel</button>
            <button onClick={saveCourse} disabled={saving} className="btn-primary flex-1">
              {saving ? 'Saving...' : editCourse ? 'Update' : 'Add Course'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Assignment Modal */}
      {assignModal && (
        <Modal isOpen={!!assignModal} onClose={() => setAssignModal(null)} title="Add Assignment" size="sm">
          <div className="space-y-4">
            <div>
              <label className="label">Name *</label>
              <input className="input" value={assignForm.name} onChange={e => setAssignForm(f => ({ ...f, name: e.target.value }))} placeholder="Midterm Exam" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Weight (%)</label>
                <input type="number" className="input" value={assignForm.weight} onChange={e => setAssignForm(f => ({ ...f, weight: Number(e.target.value) }))} />
              </div>
              <div>
                <label className="label">Max Score</label>
                <input type="number" className="input" value={assignForm.maxScore} onChange={e => setAssignForm(f => ({ ...f, maxScore: Number(e.target.value) }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Score (if graded)</label>
                <input type="number" className="input" value={assignForm.score} onChange={e => setAssignForm(f => ({ ...f, score: e.target.value }))} placeholder="Leave blank if pending" />
              </div>
              <div>
                <label className="label">Due Date</label>
                <input type="date" className="input" value={assignForm.dueDate} onChange={e => setAssignForm(f => ({ ...f, dueDate: e.target.value }))} />
              </div>
            </div>
            <div>
              <label className="label">Status</label>
              <select className="input" value={assignForm.status} onChange={e => setAssignForm(f => ({ ...f, status: e.target.value as AssignmentStatus }))}>
                <option value="pending">Pending</option>
                <option value="submitted">Submitted</option>
                <option value="graded">Graded</option>
              </select>
            </div>
            <div className="flex gap-3 pt-2">
              <button onClick={() => setAssignModal(null)} className="btn-secondary flex-1">Cancel</button>
              <button onClick={() => saveAssignment(assignModal)} disabled={!assignForm.name.trim()} className="btn-primary flex-1">Add</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
