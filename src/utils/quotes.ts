export const QUOTES = [
  {
    text: "An economist is someone who sees something that works in practice and wonders if it would work in theory.",
    author: "Ronald Reagan",
  },
  {
    text: "Economics is not a body of concrete truth, but an engine for the discovery of concrete truth.",
    author: "Alfred Marshall",
  },
  {
    text: "The curious task of economics is to demonstrate to men how little they really know about what they imagine they can design.",
    author: "F.A. Hayek",
  },
  {
    text: "In the long run we are all dead.",
    author: "John Maynard Keynes",
  },
  {
    text: "The first lesson of economics is scarcity: there is never enough of anything to fully satisfy all those who want it.",
    author: "Thomas Sowell",
  },
  {
    text: "Research is seeing what everybody else has seen and thinking what nobody else has thought.",
    author: "Albert Szent-Gyorgyi",
  },
  {
    text: "The purpose of a PhD is not to learn information. It's to learn how to create knowledge.",
    author: "Unknown",
  },
  {
    text: "Good economists are the rarest of birds — they should be simultaneously mathematician, historian, statesman, and philosopher.",
    author: "John Maynard Keynes",
  },
  {
    text: "An economist's job is not to predict the future, but to make the future worth predicting.",
    author: "Unknown",
  },
  {
    text: "Data is not information, information is not knowledge, knowledge is not understanding, understanding is not wisdom.",
    author: "Clifford Stoll",
  },
  {
    text: "The strength of a theory is not measured by how many phenomena it explains, but by how easily it can be falsified.",
    author: "Karl Popper",
  },
  {
    text: "If you can't explain it simply, you don't understand it well enough.",
    author: "Albert Einstein",
  },
  {
    text: "A ship in harbor is safe, but that is not what ships are for.",
    author: "John A. Shedd",
  },
  {
    text: "Productivity is never an accident. It is always the result of a commitment to excellence, intelligent planning, and focused effort.",
    author: "Paul J. Meyer",
  },
];

export function getDailyQuote(): { text: string; author: string } {
  const dayOfYear = Math.floor(
    (Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000
  );
  return QUOTES[dayOfYear % QUOTES.length];
}
