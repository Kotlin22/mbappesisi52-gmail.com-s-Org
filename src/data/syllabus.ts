import { EducationTier } from '../types/app';

export interface EducationTierConfig {
  id: EducationTier;
  label: string;
  curriculumNote: string;
  classes: string[];
  subjects: Record<string, string[]>;
}

export const MALAWI_SYLLABUS: Record<EducationTier, EducationTierConfig> = {
  primary: {
    id: 'primary',
    label: 'Primary (Std 1–8)',
    curriculumNote: 'Malawi Institute of Education (MIE) & MANEB PSLCE',
    classes: ['Standard 1–4 (Infant/Junior)', 'Standard 5–6 (Middle)', 'Standard 7–8 (PSLCE Exam)'],
    subjects: {
      Mathematics: [
        'Whole Numbers, Place Value & Roman Numerals',
        'Fractions, Decimals & Percentages',
        'Malawian Kwacha, Profit, Loss & Simple Interest',
        'Perimeter, Area & Volume of Shapes',
        'Ratios, Proportions & Average Speed',
        'Linear Equations & Basic Algebra',
      ],
      English: [
        'Parts of Speech & Tenses',
        'Comprehension & Summary Skills',
        'Letter Writing & Composition (PSLCE)',
        'Active and Passive Voice',
      ],
      Chichewa: [
        'Ziganizo, Mawu ndi Kalembedwe',
        'Kulemba Kalata ndi Nkhani',
        'Miyambi ndi Zifanifani za Chichewa',
        'Kumvetsa Nkhani (Comprehension)',
      ],
      'Primary Science': [
        'Human Body Systems & Nutrition',
        'Classification of Plants & Animals',
        'Light, Sound, Heat & Simple Machines',
        'Waterborne Diseases & Sanitation',
      ],
      Agriculture: [
        'Soil Types, Fertility & Conservation',
        'Maize, Groundnuts & Tobacco Husbandry',
        'Poultry & Goat Management in Malawi',
        'Farm Tools & Irrigation Farming',
      ],
      'Social & Religious Studies': [
        'Map Reading & Districts of Malawi',
        'Malawi Independence History & Civics',
        'Lakes, Rivers & Climate of Malawi',
        'Human Rights & Community Leadership',
      ],
    },
  },
  secondary: {
    id: 'secondary',
    label: 'Secondary (Form 1–4)',
    curriculumNote: 'MANEB JCE (Form 1–2) & MSCE (Form 3–4) Syllabus',
    classes: ['Form 1 (JCE)', 'Form 2 (JCE Exam)', 'Form 3 (MSCE)', 'Form 4 (MSCE Exam)'],
    subjects: {
      Mathematics: [
        'Indices, Surds & Logarithms',
        'Quadratic Equations & Factorisation',
        'Simultaneous Equations & Inequalities',
        'Circle Theorems & Trigonometry',
        'Vectors, Matrices & Transformations',
        'Probability, Statistics & Cumulative Frequency',
        'Earth Geometry & Mensuration',
      ],
      'Additional Mathematics': [
        'Polynomials & Remainder Theorem',
        'Differentiation & Rates of Change',
        'Integration & Area Under Curves',
        'Binomial Expansion & Sequences',
      ],
      Physics: [
        'Kinematics, Newton’s Laws & Momentum',
        'Work, Energy, Power & Machines',
        'Waves, Optics & Sound',
        'Current Electricity, Circuits & Magnetism',
        'Radioactivity & Nuclear Physics',
      ],
      Chemistry: [
        'Atomic Structure, Periodic Table & Bonding',
        'Mole Concept & Stoichiometry',
        'Acids, Bases, Salts & Titration',
        'Electrochemistry & Reactivity Series',
        'Organic Chemistry (Alkanes, Alkenes, Alcohols)',
      ],
      Biology: [
        'Cell Structure, Osmosis & Diffusion',
        'Photosynthesis & Plant Transport (Xylem/Phloem)',
        'Human Circulation, Respiration & Excretion',
        'Genetics, Inheritance & Evolution',
        'Ecology & Ecosystems of Lake Malawi',
      ],
      Agriculture: [
        'Soil Chemistry, pH & Fertilizer Calculations',
        'Crop Production & Pest Management',
        'Livestock Breeding & Dairy Farming',
        'Agricultural Economics & Farm Records',
      ],
      'English & Literature': [
        'MSCE Summary & Note-Making',
        'Formal Reports, Letters & Speeches',
        'Grammar, Clauses & Sentence Transformation',
        'Literary Analysis (Set Books & Poetry)',
      ],
      Geography: [
        'Map Work & Topographical Interpretation',
        'Plate Tectonics, Rift Valley & Landforms',
        'Weather, Climate & Vegetation Zones',
        'Population, Urbanisation & Trade in SADC',
      ],
      History: [
        'Pre-Colonial Kingdoms of Central Africa',
        'Colonial Rule & Chilembwe Uprising (1915)',
        'Rise of Nationalism & Malawi Independence',
        'World Wars & Post-1945 Global Politics',
      ],
      'Computer Studies': [
        'Data Representation & Binary Logic',
        'Networking, Internet & Cybersecurity',
        'Database Design & SQL Queries',
        'Programming Fundamentals & Algorithms',
      ],
    },
  },
  university: {
    id: 'university',
    label: 'University (UNIMA / MUST / MUBAS / LUANAR)',
    curriculumNote: 'Malawi Higher Education Undergraduate & Postgraduate Modules',
    classes: ['Year 1 (Foundation)', 'Year 2 (Intermediate)', 'Year 3–4 (Honours / Degree)', 'Postgraduate'],
    subjects: {
      'Engineering & Applied Mathematics': [
        'Multivariable Calculus & Partial Derivatives',
        'Ordinary Differential Equations (ODEs)',
        'Linear Algebra, Eigenvalues & Matrix Decompositions',
        'Laplace & Fourier Transforms',
        'Numerical Methods & Error Analysis',
      ],
      'Probability & Statistics': [
        'Probability Distributions (Binomial, Poisson, Normal)',
        'Hypothesis Testing, t-Tests & ANOVA',
        'Linear & Multiple Regression Modelling',
        'Sampling Theory & Survey Design',
      ],
      'Computer Science & Software Engineering': [
        'Data Structures & Algorithm Complexity (Big-O)',
        'Relational Database Normalization & Transactions',
        'Operating Systems, Concurrency & Scheduling',
        'Machine Learning Foundations & Linear Models',
      ],
      'Economics & Accounting': [
        'Microeconomic Consumer & Producer Theory',
        'Macroeconomic IS-LM, Inflation & Monetary Policy',
        'Financial Statements, Cash Flows & Ratio Analysis',
        'Econometrics & Time-Series Forecasting',
      ],
      'Public Health & Biological Sciences': [
        'Epidemiology, Incidence & Study Design',
        'Biochemistry, Enzymes & Metabolic Pathways',
        'Pharmacology & Pharmacokinetics Basics',
        'Biostatistics for Clinical & Community Trials',
      ],
      'Agricultural & Environmental Sciences': [
        'Agronomy, Climate-Smart Cropping & Soil Physics',
        'Agribusiness Value Chains & Policy in Malawi',
        'Environmental Impact Assessment (EIA)',
        'Hydrology & Water Resource Management',
      ],
    },
  },
};

export const SOLVER_SUBJECTS = [
  'Auto-Detect (Any Subject)',
  'Mathematics (All Levels)',
  'Additional Maths / Calculus',
  'Physics',
  'Chemistry',
  'Biology',
  'Agriculture',
  'Economics & Accounting',
  'Computer Science',
  'English / Literature',
  'Chichewa',
  'Geography / History',
];

export const SAMPLE_SOLVER_PROBLEMS: Array<{ label: string; subject: string; prompt: string }> = [
  {
    label: 'MSCE Quadratic',
    subject: 'Mathematics (All Levels)',
    prompt: 'Solve 3x² - 7x - 6 = 0 using both factorisation and the quadratic formula.',
  },
  {
    label: 'Simultaneous Eqs',
    subject: 'Mathematics (All Levels)',
    prompt: 'Solve the simultaneous equations: 2x + 3y = 13 and 5x - y = 7.',
  },
  {
    label: 'University Calculus',
    subject: 'Additional Maths / Calculus',
    prompt: 'Find dy/dx for y = (3x² + 1)⁵ and evaluate the gradient at x = 1.',
  },
  {
    label: 'Physics Kinematics',
    subject: 'Physics',
    prompt:
      'A minibus travelling from Lilongwe accelerates uniformly from 10 m/s to 28 m/s in 6 seconds. Calculate its acceleration and the distance covered.',
  },
  {
    label: 'Chemistry Moles',
    subject: 'Chemistry',
    prompt:
      'Calculate the mass of CO₂ produced when 25 g of calcium carbonate (CaCO₃) reacts completely with excess hydrochloric acid. (Ca=40, C=12, O=16)',
  },
];
