/** The custody record that keeps one face's atom seed, named apart so the keeper names it without the doors a vessel opens on it. */
export const faceAtomRecord = (personaGroup: string): string => {
  if (personaGroup.length === 0) throw new Error("[browser-face-atom] an atom names its PersonaGroup");
  return `face-atom/${personaGroup}`;
};
