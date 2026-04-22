export type FunModeId = "none" | "morse" | "caesar" | "rot13" | "atbash" | "binary" | "piglatin" | "leet" | "enigma";

export interface FunMode {
    id: FunModeId;
    label: string;
    emoji: string;
    encode: (text: string) => string;
    decode: (text: string) => string;
}

// ── Morse ────────────────────────────────────────────────────────────────────
const MORSE_ENC: Record<string, string> = {
    A:".-",B:"-...",C:"-.-.",D:"-..",E:".",F:"..-.",G:"--.",H:"....",I:"..",
    J:".---",K:"-.-",L:".-..",M:"--",N:"-.",O:"---",P:".--.",Q:"--.-",R:".-.",
    S:"...",T:"-",U:"..-",V:"...-",W:".--",X:"-..-",Y:"-.--",Z:"--..",
    "0":"-----","1":".----","2":"..---","3":"...--","4":"....-","5":".....",
    "6":"-....","7":"--...","8":"---.","9":"----.",
    ".":".-.-.-",",":"--..--","?":"..--..",  "!":"-.-.--","'":".----.",
};
const MORSE_DEC = Object.fromEntries(Object.entries(MORSE_ENC).map(([k, v]) => [v, k]));

function encodeMorse(text: string): string {
    return text.toUpperCase().split("").map(ch => {
        if (ch === " ") return "/";
        return MORSE_ENC[ch] ?? ch;
    }).join(" ").replace(/ \/ /g, " / ");
}

function decodeMorse(text: string): string {
    return text.split(" / ").map(word =>
        word.split(" ").map(code => MORSE_DEC[code] ?? code).join("")
    ).join(" ").toLowerCase();
}

// ── Caesar ROT3 ──────────────────────────────────────────────────────────────
function shiftChar(ch: string, shift: number): string {
    const base = ch >= "a" && ch <= "z" ? 97 : ch >= "A" && ch <= "Z" ? 65 : -1;
    if (base === -1) return ch;
    return String.fromCharCode(((ch.charCodeAt(0) - base + shift + 26) % 26) + base);
}

function caesar(text: string, shift: number): string {
    return text.split("").map(ch => shiftChar(ch, shift)).join("");
}

// ── Atbash ───────────────────────────────────────────────────────────────────
function atbash(text: string): string {
    return text.split("").map(ch => {
        if (ch >= "a" && ch <= "z") return String.fromCharCode(219 - ch.charCodeAt(0));
        if (ch >= "A" && ch <= "Z") return String.fromCharCode(155 - ch.charCodeAt(0));
        return ch;
    }).join("");
}

// ── Binary ───────────────────────────────────────────────────────────────────
function encodeBinary(text: string): string {
    return text.split("").map(ch => ch.charCodeAt(0).toString(2).padStart(8, "0")).join(" ");
}

function decodeBinary(text: string): string {
    return text.split(" ").map(b => {
        const code = parseInt(b, 2);
        return isNaN(code) ? b : String.fromCharCode(code);
    }).join("");
}

// ── Pig Latin ────────────────────────────────────────────────────────────────
const VOWELS = new Set("aeiouAEIOU");

function pigLatinWord(word: string): string {
    if (!word.match(/[a-zA-Z]/)) return word;
    const leading = word.match(/^[^a-zA-Z]*/)?.[0] ?? "";
    const trailing = word.match(/[^a-zA-Z]*$/)?.[0] ?? "";
    const core = word.slice(leading.length, word.length - trailing.length);
    if (!core) return word;
    if (VOWELS.has(core[0])) return leading + core + "way" + trailing;
    let i = 0;
    while (i < core.length && !VOWELS.has(core[i])) i++;
    const prefix = core.slice(0, i);
    const rest = core.slice(i);
    const result = rest + prefix.toLowerCase() + "ay";
    return leading + (core[0] === core[0].toUpperCase() ? result[0].toUpperCase() + result.slice(1) : result) + trailing;
}

function encodePigLatin(text: string): string {
    return text.split(/(\s+)/).map((part, i) => i % 2 === 0 ? pigLatinWord(part) : part).join("");
}

// ── L33tspeak ────────────────────────────────────────────────────────────────
const LEET_MAP: Record<string, string> = {
    a:"4",e:"3",i:"1",o:"0",s:"5",t:"7",b:"8",g:"9",l:"|",z:"2",
    A:"4",E:"3",I:"1",O:"0",S:"5",T:"7",B:"8",G:"9",L:"|",Z:"2",
};
const LEET_REV: Record<string, string> = {
    "4":"a","3":"e","1":"i","0":"o","5":"s","7":"t","8":"b","9":"g","|":"l","2":"z",
};

function encodeLeet(text: string): string {
    return text.split("").map(ch => LEET_MAP[ch] ?? ch).join("");
}
function decodeLeet(text: string): string {
    return text.split("").map(ch => LEET_REV[ch] ?? ch).join("");
}

// ── Enigma Machine ────────────────────────────────────────────────────────────
const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const ROTOR_WIRES: Record<string, string> = {
    I:   "EKMFLGDQVZNTOWYHXUSPAIBRCJ",
    II:  "AJDKSIRUXBLHWTMCQGZNPYFVOE",
    III: "BDFHJLCPRTXVZNYEIWGAKMUSQO",
};
// notch positions: rotor steps the next rotor when leaving this position
const NOTCH: Record<string, number> = { I: 16, II: 4, III: 21 }; // Q, E, V
const REFLECTOR = "YRUHQSLDPXNGOKMIEBFZCWVJAT";

function m26(n: number): number { return ((n % 26) + 26) % 26; }

function enigma(text: string): string {
    // Fixed config: right=III, middle=II, left=I, reflector=B, start=AAA
    const pos = [0, 0, 0]; // [right, middle, left]

    return text.toUpperCase().split("").map(ch => {
        if (!/[A-Z]/.test(ch)) return ch.toLowerCase();

        // Step rotors (double-stepping anomaly included)
        const midAtNotch = pos[1] === NOTCH["II"];
        const rightAtNotch = pos[0] === NOTCH["III"];
        if (midAtNotch) pos[2] = m26(pos[2] + 1);
        if (midAtNotch || rightAtNotch) pos[1] = m26(pos[1] + 1);
        pos[0] = m26(pos[0] + 1);

        let idx = ABC.indexOf(ch);

        // Forward: right→middle→left
        for (let r = 0; r < 3; r++) {
            const p = pos[r];
            const wire = ROTOR_WIRES[["III","II","I"][r]];
            idx = m26(ABC.indexOf(wire[m26(idx + p)]) - p);
        }
        // Reflector
        idx = ABC.indexOf(REFLECTOR[idx]);
        // Backward: left→middle→right
        for (let r = 2; r >= 0; r--) {
            const p = pos[r];
            const wire = ROTOR_WIRES[["III","II","I"][r]];
            idx = m26(wire.indexOf(ABC[m26(idx + p)]) - p);
        }

        return ABC[idx];
    }).join("");
}

// ── Mode registry ─────────────────────────────────────────────────────────────
export const FUN_MODES: FunMode[] = [
    {
        id: "none",
        label: "Normal",
        emoji: "💬",
        encode: t => t,
        decode: t => t,
    },
    {
        id: "morse",
        label: "Morse",
        emoji: "📡",
        encode: encodeMorse,
        decode: decodeMorse,
    },
    {
        id: "caesar",
        label: "Caesar",
        emoji: "🏛️",
        encode: t => caesar(t, 3),
        decode: t => caesar(t, -3),
    },
    {
        id: "rot13",
        label: "ROT13",
        emoji: "🔄",
        encode: t => caesar(t, 13),
        decode: t => caesar(t, 13),
    },
    {
        id: "atbash",
        label: "Atbash",
        emoji: "🪞",
        encode: atbash,
        decode: atbash,
    },
    {
        id: "binary",
        label: "Binary",
        emoji: "💻",
        encode: encodeBinary,
        decode: decodeBinary,
    },
    {
        id: "piglatin",
        label: "Pig Latin",
        emoji: "🐷",
        encode: encodePigLatin,
        decode: t => t,
    },
    {
        id: "leet",
        label: "L33tspeak",
        emoji: "🎮",
        encode: encodeLeet,
        decode: decodeLeet,
    },
    {
        id: "enigma",
        label: "Enigma",
        emoji: "⚙️",
        encode: enigma,
        decode: enigma,
    },
];

export function getFunMode(id: FunModeId): FunMode {
    return FUN_MODES.find(m => m.id === id) ?? FUN_MODES[0];
}
