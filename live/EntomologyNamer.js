/**
 * ENTOMOLOGY NAMER: THE PROCEDURAL NOMENCLATURE PROTOCOL
 * 
 * Generates unique, session-consistent, humorous names for the allied forces and neutral NPCs
 * based on the history of entomology, historical figures associated with insects, 
 * and humorous academic entomological terminology.
 */

const SESSION_SEED = Math.random() * 1000000;

const TITLES = [
    "Colonel", "Major", "Captain", "Sergeant", "Lieutenant", "Admiral", "Commodore",
    "Professor", "Doctor", "Archivist", "Chancellor", "Commissioner", "High Priest",
    "Field Marshal", "Chief Inspector", "Warden", "Exarch", "Magistrate", "Vicar",
    "Curator of Chitin", "Pupa-Wrangler", "Holometabolous Overlord", "Mandibular Marshal",
    "Thoracic Titan", "Spiracle Sentinel", "Exuviae Elder", "Tarsal Tactician",
    "Ocellus Oracle", "Cercus Captain", "Instar Inspector", "Aedeagus Arbiter",
    "Gonopod Governor", "Hemolymph Herald", "Ovipositor Officer", "Tagma Templar"
];

const HUMOROUS_RANKS = [
    "Mandible", "Chitin", "Spiracle", "Pupa", "Larva", "Instar", "Exuviae", 
    "Tarsal", "Ocellus", "Cercus", "Abdomen", "Thorax", "Elytra", "Ovipositor",
    "Gnat-Botherer", "Bee-Stinger", "Ant-Milker", "Wasp-Whisperer", "Fly-Swatter",
    "Moth-Eater", "Beetle-Browser", "Cricket-Catcher", "Mantis-Master",
    "Proventriculus Pro", "Malpighian Maven", "Spermatheca Specialist", "Trochanter Trooper",
    "Coxa Colonel", "Femur Fanatic", "Tibia Titan", "Pretarsus Private", "Labrum Lieutenant",
    "Hypopharynx Hero", "Maxilla Major", "Labium Lord", "Galea General", "Lacinia Legend"
];

const ENTOMOLOGISTS = [
    "Fabre", "Merian", "Say", "Wheeler", "Wilson", "Frisch", "Kirby", "Westwood", 
    "Latreille", "Linnaeus", "LeConte", "Packard", "Comstock", "Holland", "Fernald",
    "Snodgrass", "Wigglesworth", "Dyar", "Michener", "Berenbaum", "Lubbock", "Reaumur",
    "Muffet", "Swammerdam", "Redi", "Malpighi", "Ray", "Geoffroy", "Fabricius", 
    "Olivier", "Kirby", "Spence", "Curtis", "Stephens", "Zetterstedt", "Erichson",
    "Germar", "Guerin-Meneville", "Laporte", "Macleay", "Pascoe", "Saunders", "Stal",
    "Thomson", "Walker", "Waterhouse", "Wollaston", "Klass", "Kristensen", "Kukalova-Peck",
    "Mound", "Naumann", "Nielsen", "Quicke", "Schuh", "Sota", "Vane-Wright", "Yeates", "Zwick"
];

const HISTORICAL_FIGURES = [
    "Menes", "Aristotle", "Beelzebub", "Samson", "Aesop", "Socrates", "Darwin", "Mendel",
    "Wallace", "Bates", "Müller", "Kafka", "Herodotus", "Pliny", "Virgil", "Basho",
    "Laozi", "Zhuangzi", "Napoleon", "Urban VIII", "Frederick II", "Theodore Roosevelt",
    "Walter Reed", "Carlos Finlay", "Ronald Ross", "Honeypot-Pharaoh", "The Cicada-Emperor",
    "Lord of the Locusts", "Saint of the Silk", "Bringer of the Botfly", "The Mite-Monarch",
    "Flea-King", "Termite-Tsar", "Aphid-Autocrat", "The Mantid-Messiah"
];

const DESCRIPTORS = [
    "the Un-Metamorphosed", "the Chitinous", "the Multi-Segmented", "the Compound-Eyed",
    "the Swarming", "the Hymenopteran", "the Lepidopteran", "the Coleopteran",
    "the Hemimetabolous", "the Holometabolous", "the Drones-Only", "the Queen-Mother",
    "the Wing-Beater", "the Nectar-Sipper", "the Pheromone-Tracer", "the Silk-Weaver",
    "the Diapausal", "the Ecdysial", "the Haplodiploid", "the Batesian Mimic",
    "the Müllerian Mimic", "the Tracheal", "the Spiracular", "the Malpighian",
    "the Holoptic", "the Dichoptic", "the Apterous", "the Brachypterous",
    "the Macropterous", "the Polyneopteran", "the Sclerotized", "the Ametabolous",
    "the Paranotal", "the Paleopterous", "the Neopterous", "the Endopterygote",
    "the Exopterygote", "the Dicondylic", "the Monocondylic", "the Prognathous"
];

export class EntomologyNamer {
    /**
     * Generates a unique name based on a stable seed.
     * @param {string} id Unique identifier (like entity ID)
     * @returns {string} A full procedural name
     */
    static generate(id = "generic") {
        const seed = this.hashString(id + SESSION_SEED);
        const poly = typeof window !== 'undefined' && window.SPIRACLE_POLYGLOT;
        const random = (arr, offset = 0) => {
            if (poly && typeof poly.namerPick === 'function' && arr && arr.length) {
                return arr[poly.namerPick((seed + offset) >>> 0, arr.length) % arr.length];
            }
            const x = Math.sin(seed + offset) * 10000;
            const r = x - Math.floor(x);
            return arr[Math.floor(r * arr.length)];
        };

        const title = random(TITLES, 1);
        const rank = random(HUMOROUS_RANKS, 2);
        const scientist = random(ENTOMOLOGISTS, 3);
        const history = random(HISTORICAL_FIGURES, 4);
        const descriptor = random(DESCRIPTORS, 5);

        // Name Structure Variation
        const structures = [
            () => `${title} ${scientist}`,
            () => `${title} ${rank} ${history}`,
            () => `${title} ${scientist}-${history}`,
            () => `${rank} ${scientist} ${descriptor}`,
            () => `${title} ${history} ${descriptor}`,
            () => `${scientist} ${rank}`,
            () => `${history} the ${rank}`
        ];

        return random(structures, 6)();
    }

    /**
     * Special generator for Commanders.
     */
    static generateCommander(id) {
        const seed = this.hashString(id + "commander" + SESSION_SEED);
        const random = (arr, offset = 0) => {
            const x = Math.sin(seed + offset) * 10000;
            const r = x - Math.floor(x);
            return arr[Math.floor(r * arr.length)];
        };

        const title = random(["Grand Admiral", "Supreme Commander", "High Proctor", "Arch-Entomologist"], 1);
        const name = random(ENTOMOLOGISTS, 2);
        return `${title} ${name}`;
    }

    /**
     * Generates a unique mutation name for HMBTs.
     */
    static generateMutation(id) {
        const seed = this.hashString(id + "mutation" + SESSION_SEED);
        const random = (arr, offset = 0) => {
            const x = Math.sin(seed + offset) * 10000;
            const r = x - Math.floor(x);
            return arr[Math.floor(r * arr.length)];
        };

        const prefixes = ["Acid-Saccharine", "Mineralized", "Bio-Luminescent", "Chitin-Reinforced", "Spiracle-Ventilated", "Ganglion-Overclocked", "Copper-Enriched", "Pheromone-Leaking", "Ecdysial-Stunted", "Instar-Hypertrophied"];
        const parts = ["Carapace", "Mandibles", "Tarsi", "Ocelli", "Cerci", "Elytra", "Ovipositor", "Tracheal-Net", "Malpighian-Tube", "Proventriculus"];
        const suffixes = ["of the Abyss", "of Linnaeus", "of the Hive", "of the Great Respiration", "of the Tracheal Exodus", "of Metabolic Strain", "of Chitinous Dread", "of the Instar"];

        return `${random(prefixes, 1)} ${random(parts, 2)} ${random(suffixes, 3)}`;
    }

    static hashString(str) {
        const poly = typeof window !== 'undefined' && window.SPIRACLE_POLYGLOT;
        if (poly && typeof poly.namerHash === 'function') {
            let a = 0;
            const s = String(str || '');
            for (let i = 0; i < s.length; i++) a = (a + s.charCodeAt(i) * (i + 1)) >>> 0;
            return poly.namerHash(a >>> 0, s.length >>> 0, 7) >>> 0;
        }
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash;
        }
        return Math.abs(hash);
    }
}
