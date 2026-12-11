import type { QuestPlan } from "./schemas";

/**
 * Built-in "Cell Biology" quest used when no AI key is configured (and for the seeded demo save).
 * Place names match the biology map on slide 7 of the pitch deck.
 */
export const DEMO_SUBJECT = "Cell Biology";

const q = (prompt: string, options: string[], answerIndex: number, difficulty: number, explanation: string) =>
  ({ prompt, options, answerIndex, difficulty, explanation });

export const DEMO_QUEST: QuestPlan = {
  worlds: [
    {
      name: "The Cell Coast",
      biome: "coast",
      topics: [
        {
          name: "Cell Wall Cove",
          summary: "Plant vs animal cells and the rigid cell wall.",
          cards: [
            { front: "Cell wall", back: "A rigid layer outside the membrane of plant, fungal and bacterial cells that gives support and shape.", cue: "🧱", visual: { type: "diagram", query: "plant cell wall diagram", svg: "" } },
            { front: "Cellulose", back: "The polysaccharide that makes up plant cell walls.", cue: "🌿", visual: { type: "diagram", query: "cellulose structure", svg: "" } },
            { front: "Plant vs animal cell", back: "Plant cells have a cell wall, chloroplasts and a large central vacuole; animal cells do not.", cue: "🌱", visual: { type: "diagram", query: "plant and animal cell diagram", svg: "" } },
            { front: "Turgor pressure", back: "Pressure of water in the vacuole pushing against the cell wall, keeping plants firm.", cue: "💧", visual: { type: "svg", query: "turgor pressure diagram", svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 160\"><rect x=\"50\" y=\"14\" width=\"140\" height=\"112\" rx=\"8\" fill=\"#3E8E7E\" stroke=\"#1E2340\" stroke-width=\"3\"/><rect x=\"58\" y=\"22\" width=\"124\" height=\"96\" rx=\"6\" fill=\"#F1E4C2\" stroke=\"#1E2340\" stroke-width=\"1.5\"/><ellipse cx=\"120\" cy=\"70\" rx=\"46\" ry=\"32\" fill=\"#8FB0BE\" stroke=\"#1E2340\" stroke-width=\"2\"/><polygon points=\"114,36 120,25 126,36\" fill=\"#9E2B25\"/><polygon points=\"114,104 120,115 126,104\" fill=\"#9E2B25\"/><polygon points=\"168,64 179,70 168,76\" fill=\"#9E2B25\"/><polygon points=\"72,64 61,70 72,76\" fill=\"#9E2B25\"/><text x=\"120\" y=\"74\" text-anchor=\"middle\" font-family=\"sans-serif\" font-size=\"12\" fill=\"#1E2340\">vacuole</text><text x=\"120\" y=\"148\" text-anchor=\"middle\" font-family=\"sans-serif\" font-size=\"12\" fill=\"#1E2340\">water pushes out on the wall</text></svg>" } },
          ],
          questions: [
            q("Which structure is found in plant cells but NOT in animal cells?", ["Cell membrane", "Cell wall", "Ribosome", "Mitochondrion"], 1, 1, "Plant cells have a cellulose cell wall outside the membrane; animal cells only have the membrane."),
            q("Plant cell walls are mainly made of…", ["Cellulose", "Chitin", "Glycogen", "Cholesterol"], 0, 1, "Cellulose is a strong polysaccharide of glucose chains."),
            q("Fungal cell walls are made of…", ["Cellulose", "Peptidoglycan", "Chitin", "Starch"], 2, 2, "Fungi use chitin, the same material as insect exoskeletons."),
            q("What is the main job of the cell wall?", ["Making proteins", "Support and protection", "Releasing energy", "Storing DNA"], 1, 1, "It is rigid, so it supports the cell and stops it bursting."),
            q("A wilted plant has lost turgor pressure. What has its cells lost?", ["Glucose", "Water", "Chlorophyll", "Oxygen"], 1, 2, "Turgor comes from water in the vacuole pressing on the wall."),
            q("Which is true about the cell wall compared with the cell membrane?", ["The wall controls what enters the cell", "The wall is fully permeable; the membrane is selectively permeable", "Both are made of phospholipids", "Only animal cells have both"], 1, 3, "The wall lets most substances through; the membrane decides what enters."),
            q("Bacterial cell walls contain…", ["Cellulose", "Chitin", "Peptidoglycan", "Keratin"], 2, 2, "Peptidoglycan (murein) — the target of antibiotics like penicillin."),
            q("Why don't plant cells burst when placed in pure water?", ["They have no vacuole", "The cell wall resists expansion", "Water cannot enter plant cells", "Chloroplasts absorb the water"], 1, 3, "Water enters by osmosis but the rigid wall pushes back, so the cell becomes turgid, not lysed."),
          ],
        },
        {
          name: "Membrane Woods",
          summary: "The cell membrane and how substances move in and out.",
          cards: [
            { front: "Phospholipid bilayer", back: "Two layers of phospholipids with water-loving heads outside and water-fearing tails inside.", cue: "🫧", visual: { type: "diagram", query: "phospholipid bilayer diagram", svg: "" } },
            { front: "Diffusion", back: "Net movement of particles from high to low concentration. No energy needed.", cue: "🌫️", visual: { type: "svg", query: "diffusion diagram", svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 160\"><rect x=\"8\" y=\"16\" width=\"224\" height=\"114\" rx=\"10\" fill=\"#F1E4C2\" stroke=\"#1E2340\" stroke-width=\"2\"/><line x1=\"120\" y1=\"16\" x2=\"120\" y2=\"130\" stroke=\"#1E2340\" stroke-width=\"1.5\" stroke-dasharray=\"5 5\"/><circle cx=\"24\" cy=\"32\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><circle cx=\"44\" cy=\"48\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><circle cx=\"30\" cy=\"70\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><circle cx=\"56\" cy=\"30\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><circle cx=\"70\" cy=\"62\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><circle cx=\"22\" cy=\"104\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><circle cx=\"48\" cy=\"96\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><circle cx=\"84\" cy=\"40\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><circle cx=\"98\" cy=\"74\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><circle cx=\"64\" cy=\"112\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><circle cx=\"90\" cy=\"104\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><circle cx=\"40\" cy=\"124\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><circle cx=\"104\" cy=\"30\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><circle cx=\"78\" cy=\"86\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><circle cx=\"104\" cy=\"118\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><circle cx=\"150\" cy=\"40\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><circle cx=\"196\" cy=\"96\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><circle cx=\"214\" cy=\"52\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><circle cx=\"168\" cy=\"116\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><path d=\"M92 72 H156\" stroke=\"#1E2340\" stroke-width=\"3\"/><polygon points=\"156,64 172,72 156,80\" fill=\"#1E2340\"/><text x=\"64\" y=\"150\" text-anchor=\"middle\" font-family=\"sans-serif\" font-size=\"12\" fill=\"#1E2340\">high concentration</text><text x=\"176\" y=\"150\" text-anchor=\"middle\" font-family=\"sans-serif\" font-size=\"12\" fill=\"#1E2340\">low</text></svg>" } },
            { front: "Osmosis", back: "Diffusion of water across a partially permeable membrane, from dilute to concentrated solution.", cue: "💦", visual: { type: "diagram", query: "osmosis diagram", svg: "" } },
            { front: "Active transport", back: "Moving substances against a concentration gradient using energy (ATP) and carrier proteins.", cue: "⚡", visual: { type: "svg", query: "active transport diagram", svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 160\"><rect x=\"0\" y=\"68\" width=\"240\" height=\"26\" fill=\"#E2B340\" stroke=\"#1E2340\" stroke-width=\"2\"/><rect x=\"102\" y=\"58\" width=\"36\" height=\"46\" rx=\"9\" fill=\"#3E8E7E\" stroke=\"#1E2340\" stroke-width=\"2\"/><circle cx=\"30\" cy=\"30\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><circle cx=\"52\" cy=\"46\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><circle cx=\"72\" cy=\"24\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><circle cx=\"160\" cy=\"28\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><circle cx=\"184\" cy=\"46\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><circle cx=\"206\" cy=\"26\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><circle cx=\"224\" cy=\"50\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><circle cx=\"150\" cy=\"52\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><circle cx=\"18\" cy=\"54\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><circle cx=\"196\" cy=\"10\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><circle cx=\"40\" cy=\"120\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><circle cx=\"210\" cy=\"128\" r=\"4.5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1\"/><path d=\"M120 142 V32\" stroke=\"#9E2B25\" stroke-width=\"4\"/><polygon points=\"111,34 120,18 129,34\" fill=\"#9E2B25\"/><circle cx=\"172\" cy=\"122\" r=\"15\" fill=\"#E2B340\" stroke=\"#1E2340\" stroke-width=\"2\"/><text x=\"172\" y=\"126\" text-anchor=\"middle\" font-family=\"sans-serif\" font-size=\"11\" font-weight=\"bold\" fill=\"#1E2340\">ATP</text><text x=\"60\" y=\"152\" text-anchor=\"middle\" font-family=\"sans-serif\" font-size=\"11\" fill=\"#1E2340\">low outside</text><text x=\"232\" y=\"64\" text-anchor=\"end\" font-family=\"sans-serif\" font-size=\"11\" fill=\"#1E2340\">high inside</text></svg>" } },
          ],
          questions: [
            q("The cell membrane is described as…", ["Fully permeable", "Selectively (partially) permeable", "Impermeable", "Made of cellulose"], 1, 1, "It lets some substances through but not others."),
            q("Diffusion is the movement of particles…", ["From low to high concentration", "From high to low concentration", "Only through protein pumps", "Only in plant cells"], 1, 1, "Particles spread out down their concentration gradient."),
            q("Osmosis is the diffusion of…", ["Glucose", "Oxygen", "Water", "Salt"], 2, 1, "Osmosis is specifically about water across a partially permeable membrane."),
            q("Which process needs energy from respiration?", ["Diffusion", "Osmosis", "Active transport", "Evaporation"], 2, 2, "Active transport moves substances against the gradient, which costs ATP."),
            q("Root hair cells take in mineral ions from dilute soil. Which process do they use?", ["Diffusion", "Osmosis", "Active transport", "Transpiration"], 2, 3, "The ions are more concentrated inside the root, so they must be pumped in against the gradient."),
            q("A red blood cell is placed in pure water. What happens?", ["It shrinks", "It swells and may burst", "Nothing", "It grows a cell wall"], 1, 2, "Water enters by osmosis and animal cells have no wall to resist it."),
            q("The tails of phospholipids are…", ["Hydrophilic", "Hydrophobic", "Charged", "Made of protein"], 1, 2, "The fatty-acid tails avoid water, so they face inward."),
            q("Which factor does NOT increase the rate of diffusion?", ["Higher temperature", "Larger surface area", "Steeper concentration gradient", "Thicker membrane"], 3, 3, "A thicker membrane makes the diffusion distance longer, slowing it down."),
          ],
        },
        {
          name: "Nucleus Harbor",
          summary: "The nucleus, DNA and the organelles that build proteins.",
          cards: [
            { front: "Nucleus", back: "Holds the cell's DNA and controls its activities.", cue: "🧠", visual: { type: "diagram", query: "cell nucleus diagram", svg: "" } },
            { front: "Ribosome", back: "Tiny organelle where proteins are made (protein synthesis).", cue: "🔩", visual: { type: "diagram", query: "ribosome structure diagram", svg: "" } },
            { front: "Chromosome", back: "A long coiled DNA molecule carrying many genes. Humans have 46 in body cells.", cue: "🧬", visual: { type: "diagram", query: "chromosome diagram", svg: "" } },
            { front: "Prokaryote", back: "A cell with no nucleus — its DNA floats in the cytoplasm (e.g. bacteria).", cue: "🦠", visual: { type: "diagram", query: "prokaryote cell diagram", svg: "" } },
          ],
          questions: [
            q("Where is most of a cell's DNA found?", ["Ribosome", "Nucleus", "Cell wall", "Vacuole"], 1, 1, "The nucleus stores genetic material in eukaryotic cells."),
            q("Proteins are made on…", ["Ribosomes", "Mitochondria", "Vacuoles", "Chloroplasts"], 0, 1, "Ribosomes read mRNA and join amino acids into proteins."),
            q("How many chromosomes are in a normal human body cell?", ["23", "44", "46", "48"], 2, 1, "23 pairs = 46; gametes have 23."),
            q("Which cell type has no nucleus?", ["Plant leaf cell", "Bacterium", "Human cheek cell", "Yeast cell"], 1, 2, "Bacteria are prokaryotes; their DNA is in the cytoplasm, often with plasmids."),
            q("Small rings of DNA found in bacteria are called…", ["Plasmids", "Chromatids", "Ribosomes", "Vesicles"], 0, 2, "Plasmids often carry genes such as antibiotic resistance."),
            q("A gene is…", ["A whole chromosome", "A section of DNA coding for a protein", "A type of cell", "A protein that copies DNA"], 1, 2, "Each gene codes for a particular sequence of amino acids."),
            q("Mature red blood cells lack a nucleus. What is the main advantage?", ["They divide faster", "More room for haemoglobin", "They make more protein", "They live longer"], 1, 3, "Without a nucleus there is more space to carry oxygen-binding haemoglobin."),
            q("Which organelle sends proteins out of the cell after packaging them?", ["Golgi apparatus", "Nucleus", "Chloroplast", "Cell wall"], 0, 3, "The Golgi modifies and packages proteins into vesicles for secretion."),
          ],
        },
      ],
    },
    {
      name: "The Energy Highlands",
      biome: "mountain",
      topics: [
        {
          name: "Mitochondria Mines",
          summary: "The powerhouse of the cell and ATP.",
          cards: [
            { front: "Mitochondrion", back: "Organelle where aerobic respiration happens, releasing energy as ATP.", cue: "🔋", visual: { type: "diagram", query: "mitochondrion structure diagram", svg: "" } },
            { front: "ATP", back: "Adenosine triphosphate — the molecule cells use to carry energy.", cue: "⚡", visual: { type: "diagram", query: "adenosine triphosphate structure", svg: "" } },
            { front: "Cristae", back: "Folds of the inner mitochondrial membrane that increase surface area for respiration.", cue: "〰️", visual: { type: "svg", query: "mitochondrion cristae", svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 160\"><ellipse cx=\"120\" cy=\"72\" rx=\"106\" ry=\"56\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"3\"/><ellipse cx=\"120\" cy=\"72\" rx=\"96\" ry=\"46\" fill=\"#F1E4C2\" stroke=\"#1E2340\" stroke-width=\"2\"/><path d=\"M34 72 C 44 72, 46 32, 56 32 S 66 72, 76 72 S 86 112, 96 112 S 106 72, 116 72 S 126 32, 136 32 S 146 72, 156 72 S 166 112, 176 112 S 186 72, 206 72\" fill=\"none\" stroke=\"#3E8E7E\" stroke-width=\"7\" stroke-linecap=\"round\"/><text x=\"120\" y=\"148\" text-anchor=\"middle\" font-family=\"sans-serif\" font-size=\"12\" fill=\"#1E2340\">folds of the inner membrane</text></svg>" } },
            { front: "Muscle cells", back: "Contain many mitochondria because they need lots of energy for contraction.", cue: "💪", visual: { type: "photo", query: "skeletal muscle tissue micrograph", svg: "" } },
          ],
          questions: [
            q("Aerobic respiration mainly takes place in the…", ["Nucleus", "Mitochondria", "Ribosomes", "Chloroplasts"], 1, 1, "Mitochondria are the site of aerobic respiration."),
            q("The energy-carrying molecule made in respiration is…", ["DNA", "ATP", "Glucose", "Starch"], 1, 1, "ATP releases energy when its last phosphate is removed."),
            q("Why do muscle cells contain many mitochondria?", ["To store fat", "To release lots of energy", "To make DNA", "To absorb light"], 1, 1, "Contraction needs a lot of ATP."),
            q("The folds of the inner mitochondrial membrane are called…", ["Thylakoids", "Cristae", "Villi", "Grana"], 1, 2, "Cristae increase the surface area for the enzymes of respiration."),
            q("Mitochondria have their own…", ["Cell wall", "DNA", "Nucleus", "Chlorophyll"], 1, 3, "They contain a small circular DNA — evidence they evolved from bacteria."),
            q("Which cell would have the FEWEST mitochondria?", ["Sperm cell", "Heart muscle cell", "Fat storage cell", "Liver cell"], 2, 2, "Fat cells mainly store lipid and are not very metabolically active."),
            q("ATP stands for…", ["Adenosine triphosphate", "Amino tri-protein", "Active transport protein", "Adenine tripeptide"], 0, 2, "Adenosine + three phosphate groups."),
            q("Folded cristae increase respiration rate because they…", ["Store more glucose", "Give more surface area for enzymes", "Absorb more light", "Hold more DNA"], 1, 3, "More membrane area = more room for the respiratory enzymes and proteins."),
          ],
        },
        {
          name: "Respiration Keep",
          summary: "Aerobic and anaerobic respiration.",
          cards: [
            { front: "Aerobic respiration", back: "glucose + oxygen → carbon dioxide + water (+ lots of energy).", cue: "🫁", visual: { type: "diagram", query: "cellular respiration diagram", svg: "" } },
            { front: "Anaerobic (muscles)", back: "glucose → lactic acid (+ a little energy). No oxygen needed.", cue: "🏃", visual: { type: "photo", query: "athletics sprint start", svg: "" } },
            { front: "Anaerobic (yeast)", back: "glucose → ethanol + carbon dioxide. Called fermentation.", cue: "🍞", visual: { type: "photo", query: "bread dough rising", svg: "" } },
            { front: "Oxygen debt", back: "Extra oxygen needed after exercise to break down lactic acid.", cue: "😮‍💨", visual: { type: "photo", query: "marathon runners finish", svg: "" } },
          ],
          questions: [
            q("The products of aerobic respiration are…", ["Glucose and oxygen", "Carbon dioxide and water", "Lactic acid", "Ethanol and CO₂"], 1, 1, "glucose + oxygen → carbon dioxide + water."),
            q("Anaerobic respiration in human muscles produces…", ["Ethanol", "Lactic acid", "Oxygen", "Starch"], 1, 1, "Without enough oxygen, glucose is turned into lactic acid."),
            q("Fermentation by yeast produces…", ["Lactic acid", "Ethanol and carbon dioxide", "Oxygen and water", "Glucose"], 1, 2, "That CO₂ makes bread rise; the ethanol makes beer and wine."),
            q("Which releases MORE energy per glucose molecule?", ["Aerobic respiration", "Anaerobic respiration", "They release the same", "Neither releases energy"], 0, 2, "Aerobic respiration oxidises glucose completely, giving far more ATP."),
            q("After a sprint you keep breathing hard. Why?", ["To cool down", "To repay the oxygen debt", "To make glucose", "To produce more lactic acid"], 1, 2, "Extra oxygen is used to break down the lactic acid that built up."),
            q("Respiration is best described as…", ["Breathing in and out", "A chemical reaction releasing energy from glucose", "Making glucose from light", "Diffusion of oxygen"], 1, 1, "Breathing is ventilation; respiration is the reaction in cells."),
            q("Lactic acid build-up causes…", ["Muscle fatigue", "Faster heartbeat only", "More ATP", "Photosynthesis"], 0, 2, "It lowers pH in muscles, causing fatigue and cramp."),
            q("Which equation is aerobic respiration?", ["6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂", "C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O", "C₆H₁₂O₆ → 2C₃H₆O₃", "C₆H₁₂O₆ → 2C₂H₅OH + 2CO₂"], 1, 3, "The first is photosynthesis; the last two are anaerobic."),
          ],
        },
      ],
    },
    {
      name: "Division Peaks",
      biome: "castle",
      topics: [
        {
          name: "Mitosis Pass",
          summary: "Cell division for growth and repair.",
          cards: [
            { front: "Mitosis", back: "Cell division producing two genetically identical daughter cells.", cue: "✂️", visual: { type: "diagram", query: "mitosis stages diagram", svg: "" } },
            { front: "Cell cycle", back: "Growth and DNA copying (interphase), then mitosis, then cytokinesis.", cue: "🔄", visual: { type: "svg", query: "cell cycle diagram", svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 160\"><path d=\"M120 82 L120 22 A60 60 0 0 1 150 133.96 Z\" fill=\"#8FB0BE\" stroke=\"#1E2340\" stroke-width=\"2\"/><path d=\"M120 82 L150 133.96 A60 60 0 0 1 63.62 102.52 Z\" fill=\"#E2B340\" stroke=\"#1E2340\" stroke-width=\"2\"/><path d=\"M120 82 L63.62 102.52 A60 60 0 0 1 74.04 43.43 Z\" fill=\"#3E8E7E\" stroke=\"#1E2340\" stroke-width=\"2\"/><path d=\"M120 82 L74.04 43.43 A60 60 0 0 1 120 22 Z\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"2\"/><circle cx=\"120\" cy=\"82\" r=\"24\" fill=\"#F1E4C2\" stroke=\"#1E2340\" stroke-width=\"2\"/><text x=\"120\" y=\"86\" text-anchor=\"middle\" font-family=\"sans-serif\" font-size=\"11\" fill=\"#1E2340\">cycle</text><text x=\"160\" y=\"74\" text-anchor=\"middle\" font-family=\"sans-serif\" font-size=\"13\" font-weight=\"bold\" fill=\"#1E2340\">G1</text><text x=\"105\" y=\"127\" text-anchor=\"middle\" font-family=\"sans-serif\" font-size=\"13\" font-weight=\"bold\" fill=\"#1E2340\">S</text><text x=\"79\" y=\"78\" text-anchor=\"middle\" font-family=\"sans-serif\" font-size=\"13\" font-weight=\"bold\" fill=\"#F1E4C2\">G2</text><text x=\"102\" y=\"48\" text-anchor=\"middle\" font-family=\"sans-serif\" font-size=\"13\" font-weight=\"bold\" fill=\"#F1E4C2\">M</text><text x=\"236\" y=\"140\" text-anchor=\"end\" font-family=\"sans-serif\" font-size=\"11\" fill=\"#1E2340\">M = mitosis</text><text x=\"236\" y=\"154\" text-anchor=\"end\" font-family=\"sans-serif\" font-size=\"11\" fill=\"#1E2340\">S = DNA copied</text></svg>" } },
            { front: "Uses of mitosis", back: "Growth, repair of tissues and asexual reproduction.", cue: "🩹", visual: { type: "diagram", query: "wound healing diagram", svg: "" } },
            { front: "Stem cell", back: "An undifferentiated cell that can divide and become many cell types.", cue: "🌟", visual: { type: "diagram", query: "stem cell differentiation diagram", svg: "" } },
          ],
          questions: [
            q("Mitosis produces…", ["Two identical cells", "Four different cells", "Gametes", "One larger cell"], 0, 1, "Daughter cells are genetically identical to the parent."),
            q("Mitosis is used for…", ["Making sperm and eggs", "Growth and repair", "Fertilisation", "Respiration"], 1, 1, "Gametes are made by meiosis instead."),
            q("Before a cell divides, it must first…", ["Copy its DNA", "Lose its nucleus", "Stop respiring", "Merge with another cell"], 0, 2, "DNA is replicated during interphase so each daughter gets a full set."),
            q("The final splitting of the cytoplasm is called…", ["Interphase", "Cytokinesis", "Fertilisation", "Differentiation"], 1, 2, "Cytokinesis divides the cytoplasm and membrane into two cells."),
            q("A human skin cell with 46 chromosomes divides by mitosis. Each daughter cell has…", ["23", "46", "92", "44"], 1, 2, "Mitosis keeps the chromosome number the same."),
            q("Uncontrolled mitosis can lead to…", ["Cancer (tumours)", "Diabetes", "Anaemia", "Scurvy"], 0, 2, "When the cell cycle loses control, cells keep dividing and form tumours."),
            q("Which cells can become many different cell types?", ["Red blood cells", "Stem cells", "Nerve cells", "Sperm cells"], 1, 1, "Stem cells are undifferentiated."),
            q("In which order does the cell cycle happen?", ["Mitosis → interphase → cytokinesis", "Interphase → mitosis → cytokinesis", "Cytokinesis → mitosis → interphase", "Interphase → cytokinesis → mitosis"], 1, 3, "Grow and copy DNA, divide the nucleus, then split the cytoplasm."),
          ],
        },
        {
          name: "Meiosis Ridge",
          summary: "Making gametes and genetic variation.",
          cards: [
            { front: "Meiosis", back: "Cell division making four genetically different gametes with half the chromosomes.", cue: "🎲", visual: { type: "diagram", query: "meiosis diagram", svg: "" } },
            { front: "Haploid", back: "Having one set of chromosomes (23 in humans) — gametes are haploid.", cue: "½", visual: { type: "svg", query: "haploid cell diagram", svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 160\"><circle cx=\"120\" cy=\"70\" r=\"56\" fill=\"#F1E4C2\" stroke=\"#1E2340\" stroke-width=\"2.5\"/><rect x=\"91\" y=\"48\" width=\"10\" height=\"44\" rx=\"5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1.5\"/><rect x=\"115\" y=\"53\" width=\"10\" height=\"34\" rx=\"5\" fill=\"#3E8E7E\" stroke=\"#1E2340\" stroke-width=\"1.5\"/><rect x=\"139\" y=\"57\" width=\"10\" height=\"26\" rx=\"5\" fill=\"#E2B340\" stroke=\"#1E2340\" stroke-width=\"1.5\"/><text x=\"120\" y=\"150\" text-anchor=\"middle\" font-family=\"sans-serif\" font-size=\"13\" fill=\"#1E2340\">n: one set, no pairs</text></svg>" } },
            { front: "Diploid", back: "Having two sets of chromosomes (46 in humans) — body cells are diploid.", cue: "2️⃣", visual: { type: "svg", query: "diploid cell diagram", svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 160\"><circle cx=\"120\" cy=\"70\" r=\"56\" fill=\"#F1E4C2\" stroke=\"#1E2340\" stroke-width=\"2.5\"/><rect x=\"78\" y=\"48\" width=\"10\" height=\"44\" rx=\"5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1.5\"/><rect x=\"91\" y=\"48\" width=\"10\" height=\"44\" rx=\"5\" fill=\"#9E2B25\" stroke=\"#1E2340\" stroke-width=\"1.5\"/><rect x=\"110\" y=\"53\" width=\"10\" height=\"34\" rx=\"5\" fill=\"#3E8E7E\" stroke=\"#1E2340\" stroke-width=\"1.5\"/><rect x=\"123\" y=\"53\" width=\"10\" height=\"34\" rx=\"5\" fill=\"#3E8E7E\" stroke=\"#1E2340\" stroke-width=\"1.5\"/><rect x=\"142\" y=\"57\" width=\"10\" height=\"26\" rx=\"5\" fill=\"#E2B340\" stroke=\"#1E2340\" stroke-width=\"1.5\"/><rect x=\"155\" y=\"57\" width=\"10\" height=\"26\" rx=\"5\" fill=\"#E2B340\" stroke=\"#1E2340\" stroke-width=\"1.5\"/><text x=\"120\" y=\"150\" text-anchor=\"middle\" font-family=\"sans-serif\" font-size=\"13\" fill=\"#1E2340\">2n: chromosomes in pairs</text></svg>" } },
            { front: "Fertilisation", back: "Two haploid gametes fuse to form a diploid zygote.", cue: "💞", visual: { type: "diagram", query: "fertilisation sperm egg diagram", svg: "" } },
          ],
          questions: [
            q("Meiosis produces…", ["2 identical cells", "4 genetically different cells", "2 different cells", "4 identical cells"], 1, 1, "Two divisions give four varied gametes."),
            q("Human gametes contain how many chromosomes?", ["46", "23", "92", "12"], 1, 1, "Gametes are haploid."),
            q("Where does meiosis happen in humans?", ["Skin", "Testes and ovaries", "Liver", "Bone marrow"], 1, 2, "Meiosis only happens in the reproductive organs."),
            q("Why must gametes be haploid?", ["So the zygote ends up diploid", "To divide faster", "To survive longer", "To store more energy"], 0, 2, "23 + 23 = 46, restoring the full number at fertilisation."),
            q("Meiosis creates variation because…", ["Chromosomes are shuffled into new combinations", "DNA is copied wrongly every time", "Cells merge during meiosis", "Mitochondria swap DNA"], 0, 3, "Independent assortment and crossing over mix the parents' chromosomes."),
            q("A cell with two sets of chromosomes is…", ["Haploid", "Diploid", "Triploid", "Mutant"], 1, 1, "Diploid = 2n."),
            q("How many divisions happen in meiosis?", ["One", "Two", "Three", "Four"], 1, 2, "Meiosis I separates pairs; meiosis II separates chromatids."),
            q("Which is a key difference between mitosis and meiosis?", ["Only mitosis copies DNA first", "Meiosis halves the chromosome number", "Only meiosis happens in animals", "Mitosis makes gametes"], 1, 3, "Mitosis keeps 46; meiosis goes from 46 to 23."),
          ],
        },
      ],
    },
  ],
};
