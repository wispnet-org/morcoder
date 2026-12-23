import { morseToCharacter } from "./morse";

export function decodeMorse(morse: string): string {
    const trimmed = morse.trim();

    if (!trimmed) {
        return "";
    }

    const characters = trimmed.split(/\s+/);

    return characters
        .map(character => morseToCharacter[character] ?? "�")
        .join("");
}
