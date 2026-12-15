// Windowsill knowledge base.
// Every species fact below comes from a cited extension-service source.
// Numbers that are OUR heuristics (check intervals, multipliers) live in methodology.ts
// and are labelled as heuristics there, never here.

export type Light = "low" | "medium" | "bright" | "direct";
export const LIGHT_ORDER: Light[] = ["low", "medium", "bright", "direct"];

/** How dry the soil should get before watering (from the sources). */
export type DryRule =
  | "keep_moist"
  | "top_third_dry"
  | "top_inch_dry"
  | "dry_between"
  | "fully_dry"
  | "orchid_bark";

export type WinterReduce = "none" | "some" | "strong";
export type Level = "none" | "low" | "medium" | "high" | "unknown";

export interface Source {
  id: string;
  title: string;
  url: string;
  kind: "extension" | "industry";
}

export interface Species {
  id: string;
  latin: string;
  common: string[];
  ru: string[];
  light: { best: Light; min: Light; max: Light; note: string };
  water: { rule: DryRule; winter: WinterReduce; note: string };
  humidity?: "low" | "medium" | "high";
  coldLimitC?: number;
  temperature?: string;
  toxicity: { pets: Level; note: string };
  pests: string[];
  /** Species-specific signs used by diagnose(). */
  tags: SpeciesTag[];
  watchFor: string[];
  sources: string[];
  /** Fields the source page does not state; filled by plant type (shown to the user as an assumption). */
  inferred?: string[];
  /** Short quotes from the source backing light / water / toxicity. */
  evidence?: Record<string, string>;
}

export type SpeciesTag =
  | "fluoride_sensitive"
  | "lower_leaves_age"
  | "draft_sensitive"
  | "wilts_when_dry"
  | "variegation_needs_light"
  | "afternoon_sun_burns"
  | "change_sensitive";

const ncsu = (slug: string): Source => ({
  id: `ncsu:${slug}`,
  title: `NC State Extension Plant Toolbox — ${slug}`,
  url: `https://plants.ces.ncsu.edu/plants/${slug}/`,
  kind: "extension",
});

export const GENERAL_SOURCES: Source[] = [
  {
    id: "umd:watering",
    title: "University of Maryland Extension — Watering Indoor Plants",
    url: "https://extension.umd.edu/resource/watering-indoor-plants",
    kind: "extension",
  },
  {
    id: "illinois:light",
    title: "University of Illinois Extension — Houseplants: Lighting",
    url: "https://extension.illinois.edu/houseplants/lighting",
    kind: "extension",
  },
  {
    id: "missouri:light",
    title: "University of Missouri Extension — Lighting Indoor Houseplants (G6515)",
    url: "https://extension.missouri.edu/publications/g6515",
    kind: "extension",
  },
  {
    id: "costa:distance",
    title: "Costa Farms — hand-shadow light test (industry guide)",
    url: "https://costafarms.com/",
    kind: "industry",
  },
];

const CORE_SPECIES: Species[] = [
  {
    id: "monstera-deliciosa",
    latin: "Monstera deliciosa",
    common: ["monstera", "swiss cheese plant", "split-leaf philodendron"],
    ru: ["монстера"],
    light: { best: "medium", min: "medium", max: "bright", note: "Moderate brightness, no direct sun." },
    water: { rule: "top_third_dry", winter: "some", note: "Water thoroughly, then let the top quarter to one-third of the soil dry." },
    humidity: "high",
    coldLimitC: 16,
    temperature: "16–29 °C",
    toxicity: { pets: "low", note: "Calcium oxalate; flagged for cats, dogs and horses (low severity)." },
    pests: ["scale"],
    tags: [],
    watchFor: [],
    sources: ["ncsu:monstera-deliciosa"],
  },
  {
    id: "epipremnum-aureum",
    latin: "Epipremnum aureum",
    common: ["pothos", "golden pothos", "devil's ivy"],
    ru: ["эпипремнум", "потос", "сциндапсус"],
    light: { best: "bright", min: "low", max: "bright", note: "Bright indirect; survives low light but loses variegation." },
    water: { rule: "dry_between", winter: "some", note: "Let the well-drained mix dry out between waterings." },
    toxicity: { pets: "medium", note: "Toxic to cats and dogs (medium severity)." },
    pests: ["mealybugs", "scale"],
    tags: ["variegation_needs_light"],
    watchFor: ["Overwatering causes root rot and blackened leaf margins.", "Low light makes variegation fade."],
    sources: ["ncsu:epipremnum-aureum"],
  },
  {
    id: "dracaena-trifasciata",
    latin: "Dracaena trifasciata (Sansevieria)",
    common: ["snake plant", "mother-in-law's tongue", "sansevieria"],
    ru: ["сансевиерия", "щучий хвост", "тёщин язык"],
    light: { best: "medium", min: "low", max: "bright", note: "Partial shade; tolerates very low light." },
    water: { rule: "fully_dry", winter: "strong", note: "Dry between waterings spring–autumn; in winter every 1–2 months. Roots rot if overwatered." },
    humidity: "low",
    coldLimitC: 10,
    toxicity: { pets: "low", note: "Low severity." },
    pests: ["mealybugs", "spider mites"],
    tags: [],
    watchFor: ["Overwatering rots the roots."],
    sources: ["ncsu:dracaena-trifasciata"],
  },
  {
    id: "zamioculcas-zamiifolia",
    latin: "Zamioculcas zamiifolia",
    common: ["zz plant", "zanzibar gem"],
    ru: ["замиокулькас", "долларовое дерево"],
    light: { best: "bright", min: "low", max: "bright", note: "Bright indirect best; tolerates very low light; direct sun scalds." },
    water: { rule: "fully_dry", winter: "strong", note: "Water only when soil has dried completely: about monthly in winter, twice a month in summer. No wet feet." },
    toxicity: { pets: "medium", note: "Leaves contain calcium oxalate (medium severity)." },
    pests: ["scale"],
    tags: [],
    watchFor: ["Direct sun scalds leaves."],
    sources: ["ncsu:zamioculcas-zamiifolia"],
  },
  {
    id: "spathiphyllum",
    latin: "Spathiphyllum",
    common: ["peace lily"],
    ru: ["спатифиллум", "женское счастье"],
    light: { best: "medium", min: "low", max: "medium", note: "Partial to deep shade; no direct sun." },
    water: { rule: "top_inch_dry", winter: "some", note: "Keep moist but not soggy; let the surface dry between waterings." },
    temperature: "20–29 °C daytime",
    toxicity: { pets: "medium", note: "Medium severity." },
    pests: ["mealybugs"],
    tags: ["wilts_when_dry"],
    watchFor: ["Brown tips: too much sun, underwatering or low humidity.", "Wilts when thirsty — but overwatering can also cause wilting."],
    sources: ["ncsu:spathiphyllum", "umd:watering"],
  },
  {
    id: "ficus-lyrata",
    latin: "Ficus lyrata",
    common: ["fiddle-leaf fig"],
    ru: ["фикус лировидный", "фикус лирата"],
    light: { best: "bright", min: "medium", max: "direct", note: "2–6 h of sun; too much causes leaf scorch." },
    water: { rule: "top_inch_dry", winter: "some", note: "Sensitive to overwatering; leaves drop from too much or too little water." },
    humidity: "medium",
    coldLimitC: 13,
    toxicity: { pets: "low", note: "Low severity." },
    pests: [],
    tags: ["draft_sensitive"],
    watchFor: ["Brown spots when placed near heating/cooling vents."],
    sources: ["ncsu:ficus-lyrata"],
  },
  {
    id: "ficus-elastica",
    latin: "Ficus elastica",
    common: ["rubber plant", "rubber tree"],
    ru: ["фикус каучуконосный", "фикус эластика"],
    light: { best: "bright", min: "medium", max: "bright", note: "Bright indirect; protect from afternoon sun." },
    water: { rule: "top_inch_dry", winter: "some", note: "Water regularly but avoid overwatering; reduce when dormant." },
    humidity: "medium",
    coldLimitC: 13,
    toxicity: { pets: "medium", note: "Toxic to pets." },
    pests: ["mealybugs", "scale", "spider mites"],
    tags: ["draft_sensitive", "lower_leaves_age", "afternoon_sun_burns"],
    watchFor: ["Drafts or cold cause leaf loss.", "Occasional lower-leaf yellowing is normal."],
    sources: ["ncsu:ficus-elastica"],
  },
  {
    id: "chlorophytum-comosum",
    latin: "Chlorophytum comosum",
    common: ["spider plant"],
    ru: ["хлорофитум"],
    light: { best: "medium", min: "medium", max: "bright", note: "Medium light, no direct sun." },
    water: { rule: "top_inch_dry", winter: "some", note: "Tolerates drought; water less in winter." },
    coldLimitC: 7,
    toxicity: { pets: "none", note: "Non-toxic." },
    pests: [],
    tags: ["fluoride_sensitive"],
    watchFor: ["Chlorine/fluoride in tap water causes brown leaf tips."],
    sources: ["ncsu:chlorophytum-comosum"],
  },
  {
    id: "philodendron-hederaceum",
    latin: "Philodendron hederaceum",
    common: ["heartleaf philodendron"],
    ru: ["филодендрон лазающий", "филодендрон"],
    light: { best: "medium", min: "low", max: "bright", note: "Medium light; tolerates low." },
    water: { rule: "top_inch_dry", winter: "some", note: "Keep soil slightly moist; slow down in winter." },
    toxicity: { pets: "low", note: "Low severity." },
    pests: [],
    tags: [],
    watchFor: ["Root rot in wet soil."],
    sources: ["ncsu:philodendron-hederaceum"],
  },
  {
    id: "aloe-vera",
    latin: "Aloe vera",
    common: ["aloe", "aloe vera"],
    ru: ["алоэ", "алоэ вера"],
    light: { best: "direct", min: "bright", max: "direct", note: "Full sun to partial shade." },
    water: { rule: "fully_dry", winter: "some", note: "Let the soil dry completely between waterings; very well-drained soil, clay pot." },
    toxicity: { pets: "medium", note: "Low toxicity to humans; flagged for pets." },
    pests: [],
    tags: [],
    watchFor: ["Overwatering rots the roots."],
    sources: ["ncsu:aloe-vera"],
  },
  {
    id: "dracaena-marginata",
    latin: "Dracaena marginata",
    common: ["dragon tree", "madagascar dragon tree"],
    ru: ["драцена окаймлённая", "драцена маргината", "драцена"],
    light: { best: "bright", min: "medium", max: "bright", note: "Bright indirect." },
    water: { rule: "dry_between", winter: "some", note: "Let dry between waterings, but not severely." },
    toxicity: { pets: "low", note: "Saponins (low severity)." },
    pests: [],
    tags: ["fluoride_sensitive", "lower_leaves_age"],
    watchFor: ["Sensitive to fluoride.", "Lower leaves fall with age — normal."],
    sources: ["ncsu:dracaena-marginata"],
  },
  {
    id: "phalaenopsis",
    latin: "Phalaenopsis",
    common: ["moth orchid", "orchid"],
    ru: ["фаленопсис", "орхидея"],
    light: { best: "medium", min: "low", max: "bright", note: "Low light; an east window is ideal." },
    water: { rule: "orchid_bark", winter: "some", note: "Water in the morning with tepid water about weekly; drain completely; bark medium." },
    humidity: "high",
    toxicity: { pets: "none", note: "Non-toxic." },
    pests: [],
    tags: [],
    watchFor: ["Wrinkled leaves = not enough water.", "Soggy medium rots roots.", "Buds drop after sudden changes."],
    sources: ["ncsu:phalaenopsis"],
  },
  {
    id: "chamaedorea-elegans",
    latin: "Chamaedorea elegans",
    common: ["parlor palm"],
    ru: ["хамедорея"],
    light: { best: "bright", min: "low", max: "bright", note: "Bright indirect, tolerates low; north/east window." },
    water: { rule: "top_inch_dry", winter: "some", note: "Let soil dry slightly between waterings." },
    humidity: "medium",
    toxicity: { pets: "none", note: "Non-toxic." },
    pests: ["spider mites", "mealybugs"],
    tags: [],
    watchFor: [],
    sources: ["ncsu:chamaedorea-elegans"],
  },
  {
    id: "aglaonema-commutatum",
    latin: "Aglaonema commutatum",
    common: ["chinese evergreen", "aglaonema"],
    ru: ["аглаонема"],
    light: { best: "medium", min: "low", max: "bright", note: "Diffuse or indirect light." },
    water: { rule: "top_inch_dry", winter: "some", note: "Moist spring–fall, reduce in winter, let dry between; avoid cold water." },
    humidity: "high",
    temperature: "21–27 °C",
    toxicity: { pets: "low", note: "Low severity." },
    pests: [],
    tags: ["draft_sensitive"],
    watchFor: ["Brown leaves from dry air or drafts.", "Root rot from overwatering."],
    sources: ["ncsu:aglaonema-commutatum"],
  },
  {
    id: "nephrolepis-exaltata",
    latin: "Nephrolepis exaltata",
    common: ["boston fern", "sword fern"],
    ru: ["нефролепис", "папоротник"],
    light: { best: "bright", min: "medium", max: "bright", note: "Bright indirect." },
    water: { rule: "keep_moist", winter: "some", note: "Keep soil moist, never let it dry out; reduce in winter." },
    humidity: "high",
    temperature: "16–21 °C",
    toxicity: { pets: "none", note: "Non-toxic." },
    pests: ["scale", "spider mites"],
    tags: [],
    watchFor: ["Scale and mites in dry air.", "Root rot if soggy."],
    sources: ["ncsu:nephrolepis-exaltata"],
  },
  {
    id: "crassula-ovata",
    latin: "Crassula ovata",
    common: ["jade plant", "money tree"],
    ru: ["толстянка", "денежное дерево", "крассула"],
    light: { best: "direct", min: "bright", max: "direct", note: "Sunny, with afternoon shade." },
    water: { rule: "dry_between", winter: "strong", note: "Water moderately when soil is dry; reduce in autumn–winter." },
    toxicity: { pets: "medium", note: "Flagged for pets." },
    pests: [],
    tags: [],
    watchFor: ["Overwatering causes leaf fall and root rot."],
    sources: ["ncsu:crassula-ovata"],
  },
  {
    id: "schefflera-arboricola",
    latin: "Schefflera arboricola",
    common: ["dwarf umbrella tree", "schefflera"],
    ru: ["шеффлера"],
    light: { best: "bright", min: "medium", max: "bright", note: "Filtered light 3–4 h; direct light burns." },
    water: { rule: "dry_between", winter: "some", note: "Let the soil dry out, then soak thoroughly." },
    humidity: "high",
    toxicity: { pets: "low", note: "Low severity." },
    pests: ["spider mites", "mealybugs", "scale"],
    tags: [],
    watchFor: ["Leaf drop from soil too wet or too dry."],
    sources: ["ncsu:schefflera-arboricola"],
  },
  {
    id: "peperomia-obtusifolia",
    latin: "Peperomia obtusifolia",
    common: ["baby rubber plant", "peperomia"],
    ru: ["пеперомия"],
    light: { best: "bright", min: "medium", max: "bright", note: "Bright indirect; direct sun burns." },
    water: { rule: "top_inch_dry", winter: "some", note: "Intolerant of both wet and very dry soil." },
    humidity: "medium",
    toxicity: { pets: "none", note: "Non-toxic." },
    pests: [],
    tags: [],
    watchFor: ["Overwatering yellows leaves and rots roots."],
    sources: ["ncsu:peperomia-obtusifolia"],
  },
  {
    id: "syngonium-podophyllum",
    latin: "Syngonium podophyllum",
    common: ["arrowhead plant", "syngonium"],
    ru: ["сингониум"],
    light: { best: "medium", min: "medium", max: "bright", note: "Avoid full sun." },
    water: { rule: "keep_moist", winter: "some", note: "Moist soil." },
    humidity: "high",
    toxicity: { pets: "medium", note: "Medium severity." },
    pests: [],
    tags: [],
    watchFor: [],
    sources: ["ncsu:syngonium-podophyllum"],
  },
  {
    id: "dieffenbachia-seguine",
    latin: "Dieffenbachia seguine",
    common: ["dumb cane", "dieffenbachia"],
    ru: ["диффенбахия"],
    light: { best: "medium", min: "medium", max: "bright", note: "Indirect light." },
    water: { rule: "top_inch_dry", winter: "some", note: "Water thoroughly and let the top 2.5 cm dry completely." },
    humidity: "high",
    toxicity: { pets: "high", note: "HIGH severity — can be fatal to pets. Keep away from cats, dogs and children." },
    pests: [],
    tags: [],
    watchFor: ["Root rot and leaf spot from overwatering."],
    sources: ["ncsu:dieffenbachia-seguine"],
  },
  {
    id: "ficus-benjamina",
    latin: "Ficus benjamina",
    common: ["weeping fig", "benjamin fig", "ficus"],
    ru: ["фикус бенджамина", "фикус бенджамин"],
    light: { best: "bright", min: "low", max: "bright", note: "Best in bright indirect light; survives shade." },
    water: { rule: "top_inch_dry", winter: "some", note: "Water just often enough to keep the soil from drying out completely." },
    toxicity: { pets: "medium", note: "Listed as a problem for cats, dogs and horses (severity not stated)." },
    pests: ["scale", "aphids", "mealybugs", "thrips", "spider mites"],
    tags: ["draft_sensitive", "change_sensitive"],
    watchFor: ["Drops leaves when moved — keep it in one spot.", "Dislikes cold and drafts."],
    sources: ["ncsu:ficus-benjamina"],
  },
  {
    id: "pilea-peperomioides",
    latin: "Pilea peperomioides",
    common: ["chinese money plant", "pancake plant", "pilea"],
    ru: ["пилея", "пилея пеперомиевидная", "китайское денежное дерево"],
    light: { best: "bright", min: "medium", max: "bright", note: "Bright indirect light; gets leggy in low light." },
    water: { rule: "keep_moist", winter: "some", note: "Keep moist but well-drained; overwatering rots roots." },
    humidity: "medium",
    toxicity: { pets: "none", note: "Safe for pets and children." },
    pests: ["spider mites", "mealybugs", "fungus gnats", "scale"],
    tags: ["draft_sensitive"],
    watchFor: ["Wet leaves can get leaf spots."],
    sources: ["ncsu:pilea-peperomioides"],
  },
  {
    id: "hoya-carnosa",
    latin: "Hoya carnosa",
    common: ["wax plant", "hoya"],
    ru: ["хойя", "восковой плющ"],
    light: { best: "bright", min: "medium", max: "bright", note: "Bright indirect light year-round." },
    water: { rule: "dry_between", winter: "some", note: "Let the soil dry out between waterings; use room-temperature water." },
    humidity: "high",
    coldLimitC: 10,
    toxicity: { pets: "none", note: "Non-toxic for cats and dogs." },
    pests: ["mealybugs", "fungus gnats", "spider mites"],
    tags: [],
    watchFor: ["Cold water can shock it."],
    sources: ["ncsu:hoya-carnosa"],
  },
  {
    id: "strelitzia-reginae",
    latin: "Strelitzia reginae",
    common: ["bird of paradise", "strelitzia"],
    ru: ["стрелиция", "райская птица"],
    light: { best: "direct", min: "bright", max: "direct", note: "A well-lit, sunny spot." },
    water: { rule: "top_inch_dry", winter: "strong", note: "Water freely in spring and summer; keep drier in winter. Root rot in soggy soil." },
    temperature: "13–18 °C at night",
    toxicity: { pets: "medium", note: "Toxic to cats, dogs and horses; mild for people (mainly fruit and seeds)." },
    pests: ["mealybugs", "scale", "spider mites"],
    tags: [],
    watchFor: ["Root rot from overwatering or poor drainage."],
    sources: ["ncsu:strelitzia-reginae"],
  },
  {
    id: "dypsis-lutescens",
    latin: "Dypsis lutescens",
    common: ["areca palm", "butterfly palm", "golden cane palm"],
    ru: ["арека", "пальма арека", "хризалидокарпус", "дипсис"],
    light: { best: "bright", min: "medium", max: "bright", note: "Bright indirect light in a warm room." },
    water: { rule: "keep_moist", winter: "some", note: "Moist but not soggy in the growing season." },
    humidity: "high",
    toxicity: { pets: "none", note: "Non-toxic for cats and dogs." },
    pests: ["scale", "whiteflies", "spider mites"],
    tags: [],
    watchFor: [],
    sources: ["ncsu:dypsis-lutescens"],
  },
  {
    id: "tradescantia-zebrina",
    latin: "Tradescantia zebrina",
    common: ["inch plant", "wandering dude", "tradescantia"],
    ru: ["традесканция", "традесканция зебрина", "зебрина"],
    light: { best: "bright", min: "medium", max: "bright", note: "Filtered sun; loses lower leaves in low light." },
    water: { rule: "dry_between", winter: "some", note: "Water regularly but let the soil dry between waterings; less in winter." },
    humidity: "medium",
    temperature: "18–24 °C",
    toxicity: { pets: "low", note: "Can irritate mouth, stomach and skin (low severity)." },
    pests: ["aphids", "mealybugs", "scale", "whiteflies", "spider mites"],
    tags: [],
    watchFor: ["Root and stem rot in soggy soil."],
    sources: ["ncsu:tradescantia-zebrina"],
  },
  {
    id: "goeppertia-makoyana",
    latin: "Goeppertia (Calathea) makoyana",
    common: ["calathea", "peacock plant", "prayer plant"],
    ru: ["калатея", "калатея макоя"],
    light: { best: "medium", min: "medium", max: "bright", note: "Bright indirect light or partial shade; direct sun burns leaves." },
    water: { rule: "keep_moist", winter: "some", note: "Moist but not soggy; less in winter. Rain or distilled water — fluoride browns leaves." },
    humidity: "high",
    temperature: "18–24 °C",
    toxicity: { pets: "none", note: "Non-toxic for cats and dogs." },
    pests: ["aphids", "scale", "mealybugs", "spider mites"],
    tags: ["fluoride_sensitive", "draft_sensitive"],
    watchFor: ["Leaves roll or brown in dry air.", "Tap-water fluoride browns leaves."],
    sources: ["ncsu:goeppertia-makoyana"],
  },
  {
    id: "haworthiopsis-attenuata",
    latin: "Haworthiopsis attenuata",
    common: ["zebra haworthia", "haworthia", "zebra plant"],
    ru: ["хавортия", "хавортия полосатая"],
    light: { best: "bright", min: "low", max: "bright", note: "Bright indirect light; tolerates low light; direct sun can scorch." },
    water: { rule: "dry_between", winter: "strong", note: "Avoid overwatering; let the soil dry out between waterings." },
    coldLimitC: 10,
    toxicity: { pets: "none", note: "Non-toxic to pets and people." },
    pests: ["scale", "mealybugs"],
    tags: [],
    watchFor: ["Root rot if overwatered."],
    sources: ["ncsu:haworthiopsis-attenuata"],
  },
  {
    id: "schlumbergera-truncata",
    latin: "Schlumbergera truncata",
    common: ["christmas cactus", "thanksgiving cactus", "holiday cactus"],
    ru: ["декабрист", "шлюмбергера", "рождественник"],
    light: { best: "medium", min: "medium", max: "bright", note: "Partial shade; direct sun yellows or scorches the stems." },
    water: { rule: "dry_between", winter: "some", note: "Water thoroughly only when the mix is dry; avoid overwatering." },
    humidity: "high",
    temperature: "21–27 °C",
    toxicity: { pets: "none", note: "Non-toxic for cats and dogs." },
    pests: ["aphids", "spider mites", "scale", "mealybugs"],
    tags: ["change_sensitive"],
    watchFor: ["Buds drop after sudden temperature or light changes, or if too dry."],
    sources: ["ncsu:schlumbergera-truncata"],
  },
  {
    id: "anthurium-andraeanum",
    latin: "Anthurium andraeanum",
    common: ["anthurium", "flamingo flower", "laceleaf"],
    ru: ["антуриум", "мужское счастье"],
    light: { best: "bright", min: "medium", max: "bright", note: "Bright indirect light; direct sun scorches leaves." },
    water: { rule: "top_inch_dry", winter: "some", note: "Water when the top 2.5 cm of soil feels dry." },
    humidity: "high",
    temperature: "18–27 °C",
    toxicity: { pets: "low", note: "Calcium oxalate: mouth irritation, drooling (low severity); keep from pets and kids." },
    pests: ["aphids", "spider mites", "mealybugs", "scale"],
    tags: ["draft_sensitive"],
    watchFor: ["Yellow leaves from overwatering or poor drainage."],
    sources: ["ncsu:anthurium-andraeanum"],
  },
  {
    id: "echeveria",
    latin: "Echeveria",
    common: ["echeveria", "succulent rosette"],
    ru: ["эхеверия", "каменная роза"],
    light: { best: "direct", min: "bright", max: "direct", note: "Full sun or a bright sunny windowsill." },
    water: { rule: "fully_dry", winter: "strong", note: "Needs little water." },
    toxicity: { pets: "none", note: "Non-toxic for cats and dogs." },
    pests: [],
    tags: [],
    watchFor: ["Remove withered leaves — they can carry disease."],
    sources: ["ncsu:echeveria"],
  },
  {
    id: "alocasia-amazonica",
    latin: "Alocasia × amazonica",
    common: ["alocasia", "african mask plant", "elephant ear"],
    ru: ["алоказия", "алоказия амазоника"],
    light: { best: "bright", min: "medium", max: "bright", note: "Bright indirect light; direct sun scorches leaves." },
    water: { rule: "keep_moist", winter: "some", note: "Moist, well-drained soil; reduce watering indoors in winter." },
    humidity: "high",
    coldLimitC: 16,
    toxicity: { pets: "medium", note: "All parts toxic (calcium oxalate); also irritates skin." },
    pests: ["spider mites", "mealybugs", "aphids"],
    tags: [],
    watchFor: ["Root and stem rot from overwatering."],
    sources: ["ncsu:alocasia-x-amazonica"],
  },
];

import extra from "./kb-extra.json" with { type: "json" };

export const SPECIES: Species[] = [
  ...CORE_SPECIES,
  ...(extra as { species: Species[] }).species.filter((e) => !CORE_SPECIES.some((c) => c.id === e.id)),
];

export const SOURCES: Record<string, Source> = Object.fromEntries(
  [...GENERAL_SOURCES, ...SPECIES.map((s) => ncsu(s.sources[0].replace("ncsu:", "")))].map((s) => [s.id, s]),
);

export function getSpecies(id: string): Species | undefined {
  return SPECIES.find((s) => s.id === id);
}

const norm = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/ё/g, "е").replace(/[^\p{L}\p{N} ]/gu, " ")
    .replace(/\s+/g, " ").trim();

/** Deterministic name search over latin, English and Russian names. */
export function findSpecies(query: string, limit = 5): { species: Species; score: number }[] {
  const q = norm(query);
  if (!q) return [];
  const out: { species: Species; score: number }[] = [];
  for (const s of SPECIES) {
    const names = [s.id.replace(/-/g, " "), s.latin, ...s.common, ...s.ru].map(norm);
    let score = 0;
    for (const n of names) {
      if (n === q) score = Math.max(score, 1);
      else if (n.startsWith(q) || q.startsWith(n)) score = Math.max(score, 0.8);
      else if (n.includes(q) || q.includes(n)) score = Math.max(score, 0.6);
      else if (q.split(" ").some((w) => w.length > 3 && n.includes(w))) score = Math.max(score, 0.4);
    }
    if (score > 0) out.push({ species: s, score });
  }
  return out.sort((a, b) => b.score - a.score || a.species.id.localeCompare(b.species.id)).slice(0, limit);
}
