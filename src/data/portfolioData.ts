/** Everything the site says about Abrash. Edit here; the 3D house, the modals and the 2D view all read from this file. */
const IMG = '/assets/img/';

export interface Project { id: string; title: string; year: string; role: string; stack: string[]; image: string; live?: string; github?: string; summary: string; points: string[] }
export interface Skill { name: string; level: number; time: string; icon: string }

export const profile = {
  name: 'Abrash Arshad',
  title: 'AI Engineer / Fast Learner',
  tagline: 'I love Architecture, Technology, and Story.',
  url: 'https://abrash.dev/',
  email: 'hello@abrash.dev',
  location: 'Lahore, Pakistan',
  education: 'BSCS, Institute for Arts and Culture, Lahore (CGPA 3.5/4)',
  portrait: IMG + 'portrait.webp',
  about: IMG + '02.webp',
  /** Set to e.g. '/assets/Abrash_Resume.pdf' (and put the file in public/assets) to show a Resume button. */
  resume: null as string | null,
  bio: "Hi, I'm Abrash Arshad, a passionate Computer Science undergraduate pursuing my BSCS at the Institute for Arts and Culture, Lahore (CGPA 3.5/4), on a journey to become a skilled Machine Learning and Robotics Engineer. I specialize in Python, AI/ML pipelines, Computer Vision, NLP, and Full-Stack Development, with 130+ LeetCode problems solved and a drive to build intelligent systems with real-world impact.",
};

export const links = {
  email: { label: 'Email', handle: profile.email, url: `mailto:${profile.email}` },
  github: { label: 'GitHub', handle: '@Abrash-Official', url: 'https://github.com/Abrash-Official' },
  linkedin: { label: 'LinkedIn', handle: 'in/abrasharshad', url: 'https://www.linkedin.com/in/abrasharshad/' },
  leetcode: { label: 'LeetCode', handle: 'Abrash-Official', url: 'https://leetcode.com/u/Abrash-Official/' },
  twitter: { label: 'X / Twitter', handle: '@Abrash_Official', url: 'https://x.com/Abrash_Official' },
};
export type LinkId = keyof typeof links;

export const pillars = [
  { title: 'Architecture', icon: IMG + 'design-skills.svg', text: 'Designing scalable, intelligent systems like Graph RAG with Neo4j & FastAPI and autonomous extraction engines grounded in foundational math.' },
  { title: 'Technology', icon: IMG + 'tech.svg', text: 'Merging advanced ML and CV pipelines (YOLO, BiRefNet, OpenCV, Gemini 2.5 Flash) with lightweight full-stack apps (FastAPI, Flask, Streamlit, Web) that run smoothly even on constrained hardware.' },
  { title: 'Story', icon: IMG + 'book-open.svg', text: 'Demystifying complex algorithms through interactive education (Transformer Learning Hub) and turning neural networks into intuitive real-world tools.' },
];

export const projects: Project[] = [
  {
    id: 'rag', title: 'RAG Chatbot', year: '2025', role: 'AI Engineering / Full-Stack Development', stack: ['Python', 'FastAPI', 'LangChain', 'ChromaDB', 'Groq (Llama-3)'],
    image: IMG + 'Ragchat_Project.webp', live: 'https://rag-bot-learning.netlify.app/', github: 'https://github.com/Abrash-Official/Rag_Chatbot',
    summary: 'Two-phase privacy-focused RAG pipeline for uploading PDFs/text files, chunking & storing semantic embeddings in ChromaDB, and generating fast grounded answers with Groq, complete with interactive visual learning slides.',
    points: ['Upload, chunk and embed PDFs or text files', 'Semantic retrieval from ChromaDB', 'Grounded answers from Llama-3 on Groq', 'Interactive slides that explain each step'],
  },
  {
    id: 'transformer', title: 'Transformer Learning Hub', year: '2025', role: 'Frontend Development / AI Education', stack: ['HTML5', 'CSS3', 'JavaScript', 'Interactive 3D LLM Visualizations'],
    image: IMG + 'Transformer_Project.webp', live: 'https://learn-transformers.netlify.app/', github: 'https://github.com/drwasimahmadkhan/Learn_Transformers',
    summary: 'Interactive learning destination for "Attention Is All You Need" featuring slide decks tracing RNNs/LSTMs to self-attention, math deep dives, animated explainers, 3D visualizations, and 40+ foundational research papers.',
    points: ['Slide decks from RNNs and LSTMs to self-attention', 'Math deep dives and animated explainers', '3D visualizations of language models', '40+ foundational research papers'],
  },
];

export const lab = {
  title: 'AI & Vision Lab Highlights',
  items: [
    { title: 'Graph RAG', text: 'Knowledge-graph retrieval with Neo4j & FastAPI.' },
    { title: 'Autonomous PDF Extraction Engine', text: 'Structured data from documents with Gemini 2.5 Flash.' },
    { title: 'Computer Vision Retrieval', text: 'Detection and matting with YOLO + BiRefNet.' },
    { title: 'Sign Language Recognition', text: 'Reading hand signs with computer vision.' },
    { title: 'Speech Recognition Analysis', text: 'Measuring and explaining transcription quality.' },
  ],
};

const S = IMG + 'skills/';
export const skills: Skill[] = [
  { name: 'Python', level: 90, time: '2 yrs', icon: S + 'python.svg' },
  { name: 'GitHub', level: 90, time: '2 yrs', icon: S + 'github.svg' },
  { name: 'LeetCode', level: 90, time: '1 yr', icon: S + 'leetcode.svg' },
  { name: 'OOP', level: 80, time: '2 yrs', icon: S + 'oop.svg' },
  { name: 'DSA', level: 80, time: '1 yr', icon: S + 'dsa.svg' },
  { name: 'Pandas', level: 80, time: '1 yr', icon: S + 'pandas.svg' },
  { name: 'NumPy', level: 80, time: '1 yr', icon: S + 'numpy.svg' },
  { name: 'Matplotlib', level: 70, time: '1 yr', icon: S + 'matplotlib.svg' },
  { name: 'Computer Vision', level: 70, time: '1 yr', icon: S + 'opencv.svg' },
  { name: 'Machine Learning', level: 70, time: '1 yr', icon: S + 'scikitlearn.svg' },
  { name: 'RAG', level: 60, time: '6 mos', icon: S + 'rag.svg' },
];

export const milestones = [
  { title: 'LeetCode', value: '130+', text: 'Problems solved' },
  { title: 'AI / ML & Computer Vision', value: '5', text: 'Lab builds, from Graph RAG to sign language' },
  { title: 'Academic Honors', value: '3.5/4', text: 'CGPA, BS Computer Science' },
];

export type AchievementId = 'welcome' | 'couch' | 'channel' | 'sesame' | 'code' | 'arcade' | 'rider' | 'cat' | 'lights' | 'seats' | 'music' | 'sharks'
  | 'driver' | 'passenger' | 'horns' | 'speed' | 'lap' | 'finish' | 'bikes' | 'collector' | 'swim' | 'bait' | 'coconut' | 'hammock'
  | 'tour' | 'jumps' | 'armful' | 'parade' | 'eyes' | 'drag' | 'fast' | 'night';
export const achievements: { id: AchievementId; title: string; hint: string }[] = [
  { id: 'welcome', title: 'Welcome Home', hint: 'Take a walk around the house' },
  { id: 'couch', title: 'Couch Potato', hint: 'Sit on the living room sofa' },
  { id: 'channel', title: 'Channel Surfer', hint: 'Watch the Smart TV showcase' },
  { id: 'sesame', title: 'Open Sesame', hint: 'Open three doors, one of them the garage door' },
  { id: 'code', title: 'Code Inspector', hint: 'Inspect a project in the Projects Studio' },
  { id: 'arcade', title: 'Arcade Regular', hint: 'Play a game in the Arcade Lounge' },
  { id: 'rider', title: 'Full Throttle', hint: 'Take a motorbike for a ride outside' },
  { id: 'cat', title: 'Cat Person', hint: 'Pet the cat' },
  { id: 'lights', title: 'Lights Out', hint: 'Switch off every light in the house' },
  { id: 'seats', title: 'Musical Chairs', hint: 'Sit in five different places' },
  { id: 'music', title: 'Vinyl Lover', hint: 'Play the record in the living room' },
  { id: 'sharks', title: 'Shark Spotter', hint: 'Walk to the edge of the island and watch the water' },
  { id: 'driver', title: 'Behind the Wheel', hint: 'Drive a car out of the showroom' },
  { id: 'passenger', title: 'Shotgun', hint: 'Take a passenger seat in a car or on a motorbike' },
  { id: 'horns', title: 'Make Some Noise', hint: 'Sound the horn of ten different cars and bikes' },
  { id: 'speed', title: 'Need for Speed', hint: 'Get the speedometer on the race track to 250 km/h' },
  { id: 'lap', title: 'Clean Lap', hint: 'Drive one lap of the race track without cutting a corner' },
  { id: 'finish', title: 'Chequered Flag', hint: 'Finish a race of three laps' },
  { id: 'bikes', title: 'Two Wheels Good', hint: 'Ride all seven motorbikes' },
  { id: 'collector', title: 'The Collector', hint: 'Drive all eleven cars' },
  { id: 'swim', title: 'Into the Blue', hint: 'Go for a swim in the sea' },
  { id: 'bait', title: 'Shark Bait', hint: 'Swim out too far and meet the sharks' },
  { id: 'coconut', title: 'Island Time', hint: 'Drink a coconut at the beach bar' },
  { id: 'hammock', title: 'Do Not Disturb', hint: 'Lie down in the hammock on the beach' },
  { id: 'tour', title: 'Grand Tour', hint: 'See all five rooms, the beach, the race track and the speed strip' },
  { id: 'jumps', title: 'Spring Heels', hint: 'Jump 25 times' },
  { id: 'armful', title: 'Armful of Cat', hint: 'Pick up each of the five cats once' },
  { id: 'parade', title: 'Cat Parade', hint: 'Call the cats and walk 40 metres with them' },
  { id: 'eyes', title: 'Eyes on the Road', hint: 'Drive or ride 300 metres in first person' },
  { id: 'drag', title: 'Straight Shooter', hint: 'Finish a timed run down the speed strip' },
  { id: 'fast', title: 'The 300 Club', hint: 'Reach 300 km/h on the speed strip' },
  { id: 'night', title: 'Night Owl', hint: 'Light the campfire on the beach at night' },
];

/** What the living-room TV cycles through. */
export const channels = [
  { id: 'rag', ch: '01', title: projects[0].title, line: projects[0].role, text: projects[0].summary, image: projects[0].image, live: projects[0].live, github: projects[0].github },
  { id: 'transformer', ch: '02', title: projects[1].title, line: projects[1].role, text: projects[1].summary, image: projects[1].image, live: projects[1].live, github: projects[1].github },
  { id: 'about', ch: '03', title: 'About Me', line: profile.tagline, text: profile.bio, image: profile.about, live: undefined, github: links.github.url },
];
