// This subject page is shared by two publications. The catalogue owns its
// existing packs and editions. These links open boards owned by the main site.
(() => {
  'use strict';
  const hub = window.MBM_HUB;
  const rows = document.getElementById('rows');
  const tabs = document.getElementById('seg');
  const cards = document.getElementById('scards');
  if (!hub || (!cards && (!rows || !tabs)) || document.getElementById('spring-boards')) return;

  // Shown with no week filter: this teaching week of Spring 1 (teaching starts Tue 5 Jan 2027, Monday is staff training),
  // kept within the weeks that have boards.
  const weekLabel = n => 'Spring 1 · Week ' + n;
  // Code, subject routes, subject label, pathway, lesson number, title,
  // optional previous edition, reserve flag, subject search words and week.
  const boards = [
    ["ART_BUILD_S1_W01_P1", ["art-studio"], "Art", "BUILD", 1, "The colour of waiting", null, false, "I can use a colour change to suggest a feeling.", 1],
    ["ART_BUILD_S1_W01_P2", ["art-studio"], "Art", "BUILD", 2, "A score for a folded door", null, false, "I can join a sound and a colour cue to suggest a feeling.", 1],
    ["ART_GROW_S1_W01_P1", ["art-studio"], "Art", "GROW", 1, "What keeps moving?", null, false, "I can test how a repeated form can suggest resilience through change.", 1],
    ["ART_GROW_S1_W01_P2", ["art-studio"], "Art", "GROW", 2, "A change in the body's line", null, false, "I can make and review a sequence that suggests resilience.", 1],
    ["BUILD_RE_S1_W01", ["humanities-re"], "RE", "BUILD", 1, "How can a story show care?", null, false, "To be able to… find care in a story.", 1],
    ["CAREERS_BUILD_S1_W01", ["x-careers"], "Careers", "BUILD", 1, "Keep a spending diary", null, false, "I can track what went out and what stayed in a purse.", 1],
    ["CAREERS_LAUNCH_S1_W01", ["x-careers"], "Careers", "LAUNCH", 1, "Workplace Expectations & Behaviours", null, false, "Plan reliable shift arrival buffers and apply workplace dress, device, privacy and absence-call standards.", 1],
    ["CHALLENGE_ALL_S1_W01", ["lifeskills"], "Challenge", "ALL", 1, "First aid: keep someone safe and get help", null, false, "To follow exact UK first aid accident and choking guidance safely, practise a clear 4-point emergency call using made-up address cards, and complete a Bronze, Silver or Gold first aid Challenge sheet.", 1],
    ["COMMUNITY_GROW_S1_W01_L1", ["x-community-projects"], "Community Projects", "GROW", 1, "Review our project", null, false, "Review my own project work and use proof to choose one thing to keep or check.", 1],
    ["COMMUNITY_GROW_S1_W01_L2", ["x-community-projects"], "Community Projects", "GROW", 2, "Refresh our project focus", null, true, "Compare two ways to meet a real need and put my reasoned proposal to the group.", 1],
    ["DT_LAUNCH_S1_W01", ["x-dt", "lifeskills"], "Design and technology", "LAUNCH", 1, "Two bowls, one budget", null, false, "I can plan two balanced bowls and check their cost against a limit.", 1],
    ["GROW_RE_S1_W01", ["humanities-re"], "RE", "GROW", 1, "How can beliefs help when a plan must change?", null, false, "To be able to explain how a belief can help someone face change.", 1],
    ["HOSP_LAUNCH_S1_W01_L1", ["lifeskills"], "Hospitality", "LAUNCH", 1, "Follow the order", null, false, "I can illustrate how four different businesses get food and drink to a guest.", 1],
    ["HOSP_LAUNCH_S1_W01_L2", ["lifeskills"], "Hospitality", "LAUNCH", 2, "Read four menus", null, false, "I can compare the food types and drinks at four places and recommend an item for the café car.", 1],
    ["HUM_BUILD_S1_W01", ["humanities-re"], "Humanities", "BUILD", 1, "My week in three moments", "Humanities/BUILD_W14-W20_2026-27/BUILD_HUM_W15_My_Week_Timeline_and_Caring_Stories.html", false, "I can put three events from a week in order and tell what happened before or after.", 1],
    ["HUM_GROW_S1_W01", ["humanities-re"], "Humanities", "GROW", 1, "Protest and Rights Chronology", "Humanities/GROW_W15-W20_2026-27/GROW_HUM_W15_Rights_Timeline_and_Belief_Resilience.html", false, "Place key protest and rights events on a timeline accurately using centuries, exact year intervals, and chronological reasoning.", 1],
    ["HUM_LAUNCH_S1_W01", ["humanities-re"], "Humanities", "LAUNCH", 1, "Causes of the First World War (1914)", "Humanities/LAUNCH_W15-W20_2026-27/LAUNCH_HUM_W15_Conflict_Causes_and_Ethical_Decisions.html", false, "Explain how long-term European tensions and the June 1914 trigger interacted to cause the First World War.", 1],
    ["ICT_LAUNCH_S1_W01", ["x-ict"], "ICT", "LAUNCH", 1, "Which shelf needs attention?", null, false, "I can enter stock data, sort whole records and use the result to brief the desk.", 1],
    ["PSHE_GROW_S1_W01", ["lifeskills"], "PSHE", "GROW", 1, "Recognising Emotions & Healthy Ways to Manage Stress", null, false, "Recognise early emotion and body cues of stress in fictional cases, and build a practical reset plan.", 1],
    ["RSE_LAUNCH_S1_W01", ["x-rse"], "RSE", "LAUNCH", 1, "Wellbeing, Resilience & Mental Health Indicators", null, false, "Read sleep, workload and mood indicators in post-16 transition logs, separate temporary pressure from persistent strain, and set protective anchors and early support routes.", 1],
    ["RSHE_BUILD_S1_W01", ["x-rshe"], "RSHE", "BUILD", 1, "Signs of a Healthy Relationship", null, false, "Recognise what a healthy relationship feels like, separate healthy signs from warning signs, and know when to tell a trusted adult.", 1],
    ["SCI_BUILD_S1_W01_P1", ["science"], "Science", "BUILD", 1, "How Fossils Form and a Collector's Fieldwork", "Science/Build/W14-W20_2026-27/SCI_B_W15A_Fossil_Formation_Story_Explore.html", false, "Describe how fossils can form inside ancient sedimentary rock layers and link coastal cliff erosion to the collector's fieldwork.", 1],
    ["SCI_BUILD_S1_W01_P2", ["science"], "Science", "BUILD", 2, "Types of Fossils and a Collector's Scientific Records", "Science/Build/W14-W20_2026-27/SCI_B_W15B_Fossil_Formation_Evidence_Do.html", false, "Distinguish body and trace fossils from mould and cast preservation forms accurately, and use field evidence to explain the collector's scientific work.", 1],
    ["SCI_GROW_S1_W01_P1", ["science"], "Science", "GROW", 1, "Compare materials: hardness and conductivity", "Science/Grow/W15-W20_2026-27/SCI_G_W15A_Materials_Properties_Explore.html", false, "To test and compare scratch hardness and electrical or thermal conductivity fairly, then group materials in a two-property table.", 1],
    ["SCI_GROW_S1_W01_P2", ["science"], "Science", "GROW", 2, "Group materials: solubility and three-property specs", "Science/Grow/W15-W20_2026-27/SCI_G_W15B_Materials_Properties_Evidence_Do.html", false, "To test solubility fairly in water and combine hardness, conductivity and solubility evidence to group materials and judge which option meets a job brief.", 1],
    ["SCI_LAUNCH_S1_W01_L1", ["science"], "Science", "LAUNCH", 1, "Variation and natural selection", "Science/Launch/W15-W20_2026-27/SCI_L_W15L1_Variation_and_Natural_Selection_Introduce.html", false, "To explain how inherited traits can spread across a population over many generations using a five-link chain, source clues, and model limits.", 1],
    ["SCI_LAUNCH_S1_W01_L2", ["science"], "Science", "LAUNCH", 2, "Natural selection evidence", "Science/Launch/W15-W20_2026-27/SCI_L_W15L2_Natural_Selection_Evidence_Explore.html", false, "To read a population frequency trend accurately, keep observations separate from explanations, compare two sources using exact locators, and state limits and checks.", 1],
    ["SCI_LAUNCH_S1_W01_L3", ["science"], "Science", "LAUNCH", 3, "Natural selection explanation", "Science/Launch/W15-W20_2026-27/SCI_L_W15L3_Natural_Selection_Explanation_Do.html", false, "To build a connected five-link natural selection explanation backed by exact source locators, audit and repair common myths, and state an explicit uncertainty.", 1],
    ["VOC_BUILD_S1_W01", ["lifeskills"], "Vocational", "BUILD", 1, "My choice and my reason", null, false, "To compare a folder with a flap and a low open tray for keeping, sliding and finding two plain sheets, make a real choice with a practical reason, trial it, and review honestly.", 1],
    ["ART_BUILD_S1_W02_P1", ["art-studio"], "Art", "BUILD", 1, "Give a paper figure a mood", null, false, "I can use a shape or posture to suggest a fictional emotion.", 2],
    ["ART_BUILD_S1_W02_P2", ["art-studio"], "Art", "BUILD", 2, "Make a feeling turn", null, false, "I can make and review a two-part emotion scene.", 2],
    ["ART_GROW_S1_W02_P1", ["art-studio"], "Art", "GROW", 1, "Control the graphite edge", null, false, "I can practise mark control and record how I made a repeatable effect.", 2],
    ["ART_GROW_S1_W02_P2", ["art-studio"], "Art", "GROW", 2, "A skill score another maker can read", null, false, "I can develop control of a repeated rhythm and log a usable performance cue.", 2],
    ["BUILD_RE_S1_W02", ["humanities-re"], "RE", "BUILD", 1, "How can we choose a fair act?", null, false, "To be able to… talk about right and wrong acts.", 2],
    ["CAREERS_BUILD_S1_W02", ["x-careers"], "Careers", "BUILD", 1, "Get to work on time", null, false, "I can work back from a shift to find when to leave.", 2],
    ["CAREERS_LAUNCH_S1_W02", ["x-careers"], "Careers", "LAUNCH", 1, "Health & Safety at Work", null, false, "Identify workplace hazards, read the safety sign categories in the guide accurately, apply safe trainee controls without touching live faults, and report to a supervisor.", 2],
    ["CHALLENGE_ALL_S1_W02", ["lifeskills"], "Challenge", "ALL", 1, "Our world and my country", null, false, "To read maps accurately, give clear step directions, find countries sharing UK latitude and longitude or check flag proportions, use the 4-step resilience routine, and complete a real Challenge sheet.", 2],
    ["COMMUNITY_GROW_S1_W02_L1", ["x-community-projects"], "Community Projects", "GROW", 1, "Choose a goal that fits", null, false, "Choose a useful draft goal that fits a need and the conditions we can check today.", 2],
    ["COMMUNITY_GROW_S1_W02_L2", ["x-community-projects"], "Community Projects", "GROW", 2, "Make our goal clear", null, false, "Refine my first goal with a partner so the action, scope, role and review are clear.", 2],
    ["DT_LAUNCH_S1_W02", ["x-dt", "lifeskills"], "Design and technology", "LAUNCH", 1, "Fold a safe cold wrap", null, false, "I can prepare a cold wrap in three steps and explain a safety check.", 2],
    ["GROW_RE_S1_W02", ["humanities-re"], "RE", "GROW", 1, "How does one faith account link hardship and hope?", null, false, "To be able to explain how one faith account links hardship and hope.", 2],
    ["HOSP_LAUNCH_S1_W02_L1", ["lifeskills"], "Hospitality", "LAUNCH", 1, "Spot the route from risk to food", null, false, "I can mark presentation and hygiene risks in a scene and pair each fix with its reason.", 2],
    ["HOSP_LAUNCH_S1_W02_L2", ["lifeskills"], "Hospitality", "LAUNCH", 2, "Make the camera prove it", null, false, "I can make and label contrasting images that show a hygiene change and a presentation change.", 2],
    ["HUM_BUILD_S1_W02", ["humanities-re"], "Humanities", "BUILD", 1, "Two phones, one job", null, false, "I can compare an older and a newer object using one thing I can see on each.", 2],
    ["HUM_GROW_S1_W02", ["humanities-re"], "Humanities", "GROW", 1, "Investigating Campaigns Through Sources", null, false, "Use primary and secondary sources to investigate a campaign for rights and change, checking provenance, viewpoint, and usefulness.", 2],
    ["HUM_LAUNCH_S1_W02", ["humanities-re"], "Humanities", "LAUNCH", 1, "Studying the Holocaust Sensitively", null, false, "Study the history of the Holocaust accurately and sensitively, explaining key 1933–1945 stages and why 27 January is marked.", 2],
    ["ICT_LAUNCH_S1_W02", ["x-ict"], "ICT", "LAUNCH", 1, "Make the totals visible", null, false, "I can use cell references to calculate totals and make a chart the desk reader can check.", 2],
    ["PSHE_GROW_S1_W02", ["lifeskills"], "PSHE", "GROW", 1, "Building Personal Resilience & a Growth Mindset", null, false, "Reframe fixed-mindset setback statements in fictional cases and select specific practice strategies that build resilience.", 2],
    ["RSE_LAUNCH_S1_W02", ["x-rse"], "RSE", "LAUNCH", 1, "Managing Stress, Timetables & Transition Change", null, false, "Total real travel, study and routine commitments during post-16 change, expose zero-margin pinch points, and redesign schedules with calm buffers, rest breaks and early advisor check-ins.", 2],
    ["RSHE_BUILD_S1_W02", ["x-rshe"], "RSHE", "BUILD", 1, "Safe and Unsafe Touch Rules", null, false, "Identify safe and unsafe touch using four clear taught rules and state the calm 3-step trusted-adult safety action.", 2],
    ["SCI_BUILD_S1_W02", ["science"], "Science", "BUILD", 1, "Fossil clues and evidence", null, false, "Use fossil records to separate a visible clue from an idea and an unknown.", 2],
    ["SCI_BUILD_S1_W02_P2", ["science"], "Science", "BUILD", 2, "Reading Fossil Evidence and Its Limits", null, false, "Draw disciplined, evidence-backed inferences from fossil features and rock layers while stating clear limitations and what extra evidence would strengthen a claim.", 2],
    ["SCI_GROW_S1_W02_P1", ["science"], "Science", "GROW", 1, "Dissolving and getting a solid back", null, false, "Classify three mixture records, control the test and plan safe recovery.", 2],
    ["SCI_GROW_S1_W02_P2", ["science"], "Science", "GROW", 2, "Getting the solid back", null, false, "Predict and investigate solid recovery from solution using gram mass records, conservation reasoning, and experimental limits.", 2],
    ["SCI_LAUNCH_S1_W02_L1", ["science"], "Science", "LAUNCH", 1, "Reading evolution evidence", null, false, "To read evolution trait graphs using exact values and percentage-point units, separate trends from unproven causes, and state sampling and mechanism limits.", 2],
    ["SCI_LAUNCH_S1_W02_L2", ["science"], "Science", "LAUNCH", 2, "Compare counts and shares", null, false, "Calculate changes in sample counts and shares and qualify a claim about evolution.", 2],
    ["SCI_LAUNCH_S1_W02_L3", ["science"], "Science", "LAUNCH", 3, "An evidence-based evolution account", null, false, "Write a bounded evolution account citing exact source locators and units, separating trend from cause, and stating open verification checks.", 2],
    ["VOC_BUILD_S1_W02", ["lifeskills"], "Vocational", "BUILD", 1, "One task with a partner", null, false, "To plan agreed accessible parts with a partner, use polite requests and replies, and jointly check one shared work tray (2 sheets, 2 pencils, 1 help card).", 2],
    ["ART_BUILD_S1_W03_P1", ["art-studio"], "Art", "BUILD", 1, "Look into an artist's sky", null, false, "I can link a feeling reading to a detail in an artist's work.", 3],
    ["ART_BUILD_S1_W03_P2", ["art-studio"], "Art", "BUILD", 2, "A small gallery voice", null, false, "I can make an artist response and explain its feeling to a visitor.", 3],
    ["ART_GROW_S1_W03_P1", ["art-studio"], "Art", "GROW", 1, "Plan for a visible setback", null, false, "I can plan a resilience artwork with an obstacle and an observable response.", 3],
    ["ART_GROW_S1_W03_P2", ["art-studio"], "Art", "GROW", 2, "Rehearse the plan before fixing it", null, false, "I can test a resilience plan and revise one making instruction.", 3],
    ["BUILD_RE_S1_W03", ["humanities-re"], "RE", "BUILD", 1, "How can sorry help put things right?", null, false, "To be able to… see how saying sorry can help.", 3],
    ["CAREERS_BUILD_S1_W03", ["x-careers"], "Careers", "BUILD", 1, "A good first day at work", null, false, "I can get ready for a shift and put a mistake right.", 3],
    ["CAREERS_LAUNCH_S1_W03", ["x-careers"], "Careers", "LAUNCH", 1, "Experiencing Work: Placement & Shift Simulation", null, false, "Sequence a simulated work-placement shift so induction, deadline jobs, protected rest breaks and supervisor sign-offs fit every constraint.", 3],
    ["CHALLENGE_ALL_S1_W03", ["lifeskills"], "Challenge", "ALL", 1, "Make it by hand", null, false, "To follow a practical craft method step by step, maintain strict needle-count and scissors safety, test quality honestly, and complete a real Bronze, Silver or Gold craft Challenge sheet.", 3],
    ["COMMUNITY_GROW_S1_W03_L1", ["x-community-projects"], "Community Projects", "GROW", 1, "Plan the task steps", null, false, "Build an ordered task plan from our goal and show where my own job fits.", 3],
    ["COMMUNITY_GROW_S1_W03_L2", ["x-community-projects"], "Community Projects", "GROW", 2, "Check our task plan", null, false, "Check whether our task plan is ready and report one gap, its owner and a safe backup.", 3],
    ["DT_LAUNCH_S1_W03", ["x-dt", "lifeskills"], "Design and technology", "LAUNCH", 1, "What should the next batch change?", null, false, "I can evaluate a dish using taste evidence, cost per portion and a nutrition detail.", 3],
    ["GROW_RE_S1_W03", ["humanities-re"], "RE", "GROW", 1, "What do two sacred-text stories say about not giving up?", null, false, "To be able to explain an idea of resilience in two sacred-text stories.", 3],
    ["HOSP_LAUNCH_S1_W03_L1", ["lifeskills"], "Hospitality", "LAUNCH", 1, "Dress for the job", null, false, "I can compare uniforms in five food businesses and explain what each item does at work.", 3],
    ["HOSP_LAUNCH_S1_W03_L2", ["lifeskills"], "Hospitality", "LAUNCH", 2, "Kit out four crew", null, false, "I can justify a uniform design and check the cost for one person and a crew of four.", 3],
    ["HUM_BUILD_S1_W03", ["humanities-re"], "Humanities", "BUILD", 1, "Read the pictures in time order", null, false, "I can order three pictures on a timeline and point to a clue that fixes their order.", 3],
    ["HUM_GROW_S1_W03", ["humanities-re"], "Humanities", "GROW", 1, "Causes and Consequences of Protest", null, false, "Explain the long-term causes, short-term trigger, organised action, and short- and long-term consequences of a real protest movement.", 3],
    ["HUM_LAUNCH_S1_W03", ["humanities-re"], "Humanities", "LAUNCH", 1, "Evaluating Survivor Testimony", null, false, "Evaluate curated survivor testimony accurately and respectfully by checking provenance, lived value, and historical cross-checks.", 3],
    ["ICT_LAUNCH_S1_W03", ["x-ict"], "ICT", "LAUNCH", 1, "A notice people can use", null, false, "I can make and test a digital notice that helps a real reader complete a desk action.", 3],
    ["PSHE_GROW_S1_W03", ["lifeskills"], "PSHE", "GROW", 1, "Understanding Mental Health & Where to Get Support", null, false, "Distinguish everyday emotional dips from ongoing mental-health strain in fictional cases, and match safe generic support routes.", 3],
    ["RSE_LAUNCH_S1_W03", ["x-rse"], "RSE", "LAUNCH", 1, "Online Safety, Media Verification & Digital Boundaries", null, false, "Check online claims laterally outside viral feeds, spot financial and identity scam hooks, uphold legal and privacy boundaries around images, and route coercion or rumours safely.", 3],
    ["RSHE_BUILD_S1_W03", ["x-rshe"], "RSHE", "BUILD", 1, "Naming Feelings Clearly", null, false, "Name feelings accurately from clues on third-person cards, check gently rather than guessing, and match strong feelings to calm resets and trusted-adult help.", 3],
    ["SCI_BUILD_S1_W03_P1", ["science"], "Science", "BUILD", 1, "What soil is made of", null, false, "Use clues to sort four parts of soil and repair a claim about a dark patch.", 3],
    ["SCI_BUILD_S1_W03_P2", ["science"], "Science", "BUILD", 2, "Which soil claim fits?", null, false, "Compare two soil records and explain what they show about rock and dead matter.", 3],
    ["SCI_GROW_S1_W03_P1", ["science"], "Science", "GROW", 1, "Heat moving through materials", null, false, "Compare thermal conduction across materials using fair temperature-rise data (°C), advise on real uses, and state test limits.", 3],
    ["SCI_GROW_S1_W03_P2", ["science"], "Science", "GROW", 2, "Testing an electrical path", null, false, "To classify electrical conductors and insulators from a controlled low-voltage circuit test, spot when a failed control makes a result unclear, and plan a fair safe repeat.", 3],
    ["SCI_LAUNCH_S1_W03_L1", ["science"], "Science", "LAUNCH", 1, "Selective breeding over generations", null, false, "Explain how choosing parents can change an inherited trait over generations and why variation matters.", 3],
    ["SCI_LAUNCH_S1_W03_L2", ["science"], "Science", "LAUNCH", 2, "Genetic engineering", null, false, "Describe how direct DNA changes link via proteins to traits, contrast with breeding and environment, and plan verification checks.", 3],
    ["SCI_LAUNCH_S1_W03_L3", ["science"], "Science", "LAUNCH", 3, "Breeding or a DNA change", null, false, "To compare selective breeding and genetic engineering from recorded actions, distinguish both from environmental effects and natural selection, and keep claims within evidence limits.", 3],
    ["VOC_BUILD_S1_W03", ["lifeskills"], "Vocational", "BUILD", 1, "Our turns to check", null, false, "Share the checker role and show what each person did on their own turn.", 3],
    ["ART_BUILD_S1_W04_P1", ["art-studio"], "Art", "BUILD", 1, "The drag of a dry brush", null, false, "I can try a new dry-brush mark and keep evidence of its effect.", 4],
    ["ART_BUILD_S1_W04_P2", ["art-studio"], "Art", "BUILD", 2, "A print for the scene change", null, false, "I can use and review a repeated print to change a scene.", 4],
    ["ART_GROW_S1_W04_P1", ["art-studio"], "Art", "GROW", 1, "Make the difficult middle", null, false, "I can construct a resilience piece whose turning point can be read.", 4],
    ["ART_GROW_S1_W04_P2", ["art-studio"], "Art", "GROW", 2, "Let the audience find the return", null, false, "I can finish and present my resilience piece with evidence of its turning point.", 4],
    ["BUILD_RE_S1_W04", ["humanities-re"], "RE", "BUILD", 1, "How do people care in a shared place?", null, false, "To be able to… spot care in a community.", 4],
    ["CAREERS_BUILD_S1_W04", ["x-careers"], "Careers", "BUILD", 1, "Make an appointment", null, false, "I can book a time that fits and pass on a short work message.", 4],
    ["CAREERS_LAUNCH_S1_W04", ["x-careers"], "Careers", "LAUNCH", 1, "Following Instructions & Teamwork", null, false, "Follow multi-step workplace SOPs in order, use check-back when instructions are unclear, coordinate team role splits and write exact handovers.", 4],
    ["CHALLENGE_ALL_S1_W04", ["lifeskills"], "Challenge", "ALL", 1, "Speak, sign and perform", null, false, "To perform clearly using steady pace, deliberate pauses, expression, or chest-high signing space, follow strict audio-only privacy rules, and complete a Bronze, Silver or Gold performance Challenge sheet.", 4],
    ["COMMUNITY_GROW_S1_W04_L1", ["x-community-projects"], "Community Projects", "GROW", 1, "Practise a task skill", null, false, "Practise one skill from my role, keep my own sample and use a reader's reply to guide the next try.", 4],
    ["COMMUNITY_GROW_S1_W04_L2", ["x-community-projects"], "Community Projects", "GROW", 2, "Improve through practice", null, false, "Repeat my skill with one planned change and compare both attempts using the same check.", 4],
    ["DT_LAUNCH_S1_W04", ["x-dt", "lifeskills"], "Design and technology", "LAUNCH", 1, "Choose a cloth for the job", null, false, "I can choose a fabric and a joining technique from a test and a product brief.", 4],
    ["GROW_RE_S1_W04", ["humanities-re"], "RE", "GROW", 1, "How can two worldviews respond to the same difficulty?", null, false, "To be able to compare how two worldviews respond to difficulty.", 4],
    ["HOSP_LAUNCH_S1_W04_L1", ["lifeskills"], "Hospitality", "LAUNCH", 1, "What can the sources establish?", null, false, "I can compare allergy and intolerance using fact cards, a real packet label and a health-service page.", 4],
    ["HOSP_LAUNCH_S1_W04_L2", ["lifeskills"], "Hospitality", "LAUNCH", 2, "A leaflet for a new crew member", null, false, "I can make a usable crew leaflet that separates everyday food queries from an emergency.", 4],
    ["HUM_BUILD_S1_W04", ["humanities-re"], "Humanities", "BUILD", 1, "What changed in our patch?", null, false, "I can talk about a change in a familiar place using two views and a fixed point.", 4],
    ["HUM_GROW_S1_W04", ["humanities-re"], "Humanities", "GROW", 1, "Evaluating Historical Significance", null, false, "Evaluate the historical significance of a person who created change using clear criteria, exact evidence, and fair limitations.", 4],
    ["HUM_LAUNCH_S1_W04", ["humanities-re"], "Humanities", "LAUNCH", 1, "Significance of Remembrance", null, false, "Evaluate why societies remember 20th-century conflict and the Holocaust using historical-significance criteria.", 4],
    ["ICT_LAUNCH_S1_W04", ["x-ict"], "ICT", "LAUNCH", 1, "Edit the fault the reader found", null, false, "I can use reader evidence to edit a digital product and check whether the change helped.", 4],
    ["PSHE_GROW_S1_W04", ["lifeskills"], "PSHE", "GROW", 1, "Staying Safe Online: Risks & My Digital Footprint", null, false, "Audit digital-footprint leaks and online contact or scam risks in fictional cases, and conclude safe privacy actions.", 4],
    ["RSE_LAUNCH_S1_W04", ["x-rse"], "RSE", "LAUNCH", 1, "Consent and a changed choice", null, false, "Use a story clue to explain free consent, a respectful response and a safe route for help.", 4],
    ["RSHE_BUILD_S1_W04", ["x-rshe"], "RSHE", "BUILD", 1, "Showing Kind Friendship", null, false, "Show how to be a kind friend through practical help, respectful listening, calm disagreement, and involving a trusted adult for safety worries.", 4],
    ["SCI_BUILD_S1_W04_P1", ["science"], "Science", "BUILD", 1, "Water through soil", null, false, "Compare how easily water drains through different soils using fair ml results, grain-gap clues, and packing limits.", 4],
    ["SCI_BUILD_S1_W04_P2", ["science"], "Science", "BUILD", 2, "A fair soil comparison", null, false, "To compare how easily water passes through different soils using two fair runs, exclude spoiled tests honestly, and plan a controlled repeat safely.", 4],
    ["SCI_GROW_S1_W04_P1", ["science"], "Science", "GROW", 1, "Plan a fair materials test", null, false, "Design a fair comparison of three materials and a results table with units.", 4],
    ["SCI_GROW_S1_W04_P2", ["science"], "Science", "GROW", 2, "Recording and judging a fair test", null, false, "Record raw and calculated absorbency values with ml units, audit repeat patterns and spills honestly, and qualify conclusions.", 4],
    ["SCI_LAUNCH_S1_W04_L1", ["science"], "Science", "LAUNCH", 1, "Evaluating a changed crop", null, false, "To weigh benefits, risks, trial limits, and human values for a specific genetically modified crop case and give reasoned provisional advice.", 4],
    ["SCI_LAUNCH_S1_W04_L2", ["science"], "Science", "LAUNCH", 2, "Trace a claim about a GM crop", null, false, "Check three source types and plan a four-slide account of a crop claim.", 4],
    ["SCI_LAUNCH_S1_W04_L3", ["science"], "Science", "LAUNCH", 3, "Present and review a GM judgement", null, false, "Present a four-part judgement, answer an evidence challenge and revise or defend one claim.", 4],
    ["VOC_BUILD_S1_W04", ["lifeskills"], "Vocational", "BUILD", 1, "Space for my task", null, false, "Solve a simple everyday problem by identifying what blocks my work space, trying a safe plan, and checking my whole sheet lies flat.", 4],
    ["ART_BUILD_S1_W05_P1", ["art-studio"], "Art", "BUILD", 1, "A second look from the doorway", null, false, "I can review a piece against the feeling I meant.", 5],
    ["ART_BUILD_S1_W05_P2", ["art-studio"], "Art", "BUILD", 2, "Test one change in the light", null, false, "I can make one improvement and compare the two versions.", 5],
    ["ART_GROW_S1_W05_P1", ["art-studio"], "Art", "GROW", 1, "Find the feedback you can act on", null, false, "I can weigh feedback against my aim and identify a testable improvement.", 5],
    ["ART_GROW_S1_W05_P2", ["art-studio"], "Art", "GROW", 2, "Keep, reverse or adapt the edit", null, false, "I can make a fair comparison and decide which revision serves my aim.", 5],
    ["BUILD_RE_S1_W05", ["humanities-re"], "RE", "BUILD", 1, "What kind act could I plan?", null, false, "To be able to… think of one kind act I could take.", 5],
    ["CAREERS_BUILD_S1_W05", ["x-careers"], "Careers", "BUILD", 1, "My first pay", null, false, "I can change a pay plan when one price goes up.", 5],
    ["CAREERS_LAUNCH_S1_W05", ["x-careers"], "Careers", "LAUNCH", 1, "Customer Service Skills: Policy & Polite Escalation", null, false, "Respond calmly to customer enquiries, check receipts and days against store policy limits and the £25 trainee authority cap, and escalate politely when needed.", 5],
    ["CHALLENGE_ALL_S1_W05", ["lifeskills"], "Challenge", "ALL", 1, "Make it on screen", null, false, "To plan and design clear digital leaflets, party invitations, 6-to-8-slide presentations, or composer fact pages, work out gross-to-net payslip sums accurately, and complete a Bronze, Silver or Gold Challenge sheet.", 5],
    ["COMMUNITY_GROW_S1_W05_L1", ["x-community-projects"], "Community Projects", "GROW", 1, "Choose and check our kit", null, false, "Work safely using correct equipment and protective wear by matching items to our task, checking fit and condition with an adult, and stopping to report any failed check.", 5],
    ["COMMUNITY_GROW_S1_W05_L2", ["x-community-projects"], "Community Projects", "GROW", 2, "Follow a safe work routine", null, false, "Work safely using correct equipment and protective wear by following agreed adult steps, stopping to report any mid-task problem or change, and finishing with instructed storage.", 5],
    ["DT_LAUNCH_S1_W05", ["x-dt", "lifeskills"], "Design and technology", "LAUNCH", 1, "Two pieces that line up", null, false, "I can measure, cut and join two matched panels accurately.", 5],
    ["GROW_RE_S1_W05", ["humanities-re"], "RE", "GROW", 1, "How can festivals express spring or a new start?", null, false, "To be able to say how two festivals show spring or a new start.", 5],
    ["HOSP_LAUNCH_S1_W05_L1", ["lifeskills"], "Hospitality", "LAUNCH", 1, "Set a cover from the diner's seat", null, false, "I can lay one cover, label its parts and explain how the layout helps a diner.", 5],
    ["HOSP_LAUNCH_S1_W05_L2", ["lifeskills"], "Hospitality", "LAUNCH", 2, "Four places ready together", null, false, "I can lay a table for four, check it from every seat and leave evidence of my own demonstration.", 5],
    ["HUM_BUILD_S1_W05", ["humanities-re"], "Humanities", "BUILD", 1, "A question for the archive", null, false, "I can ask a clear question about the past and name a source that might help.", 5],
    ["HUM_GROW_S1_W05", ["humanities-re"], "Humanities", "GROW", 1, "Writing a Structured Historical Account", null, false, "Plan and write a structured, chronological historical account with exact facts and measured causal linking phrases.", 5],
    ["HUM_LAUNCH_S1_W05", ["humanities-re"], "Humanities", "LAUNCH", 1, "Designing a Respectful Digital Memorial", null, false, "Design a reflective, historically accurate offline digital memorial meeting strict dignity, restraint, and attribution standards.", 5],
    ["ICT_LAUNCH_S1_W05", ["x-ict"], "ICT", "LAUNCH", 1, "What belongs in the shared copy?", null, false, "I can minimise a shared data set and check who can see it before release.", 5],
    ["PSHE_GROW_S1_W05", ["lifeskills"], "PSHE", "GROW", 1, "Knowing How to Report Concerns & Seek Help", null, false, "Sequence safe evidence-preserving and dual-reporting steps for fictional online or peer concerns, and script clear help-seeking.", 5],
    ["RSE_LAUNCH_S1_W05", ["x-rse"], "RSE", "LAUNCH", 1, "Sexual health and getting advice", null, false, "To create a plain-fact guide explaining why feeling well does not rule out an STI, distinguishing pregnancy prevention from STI risk reduction, and explaining confidential advice with clear safety limits.", 5],
    ["RSHE_BUILD_S1_W05", ["x-rshe"], "RSHE", "BUILD", 1, "Asking a Trusted Adult for Help", null, false, "Know how to ask a trusted adult for help when worried using a clear two-part message, spoken or non-spoken options, and a backup trusted adult.", 5],
    ["SCI_BUILD_S1_W05_P1", ["science"], "Science", "BUILD", 1, "Which soil keeps more water?", null, false, "Use the empty setup to estimate water held by three soils and plan a fair repeat.", 5],
    ["SCI_BUILD_S1_W05_P2", ["science"], "Science", "BUILD", 2, "Record soil water results", null, false, "Record two-run soil water retention data with ml units, subtract empty-setup hold-up, and use a 0–50 ml chart to make a bounded claim.", 5],
    ["SCI_GROW_S1_W05_P1", ["science"], "Science", "GROW", 1, "How the digestive system works", null, false, "To design an accurate digestive system map tracing the 7-stop food route, linking organs to main jobs, and explaining how small nutrients enter the blood at the small intestine.", 5],
    ["SCI_GROW_S1_W05_P2", ["science"], "Science", "GROW", 2, "How blood links body systems", null, false, "Trace a full blood route and show how oxygen and nutrients reach a cell.", 5],
    ["SCI_LAUNCH_S1_W05_L1", ["science"], "Science", "LAUNCH", 1, "Variation and selection evidence check", null, false, "Explain how inherited variation and reproductive differences can change a population over generations.", 5],
    ["SCI_LAUNCH_S1_W05_L2", ["science"], "Science", "LAUNCH", 2, "Assessment of breeding and DNA change", null, false, "Compare selective breeding with direct DNA change (GM), link trial figures to a bounded claim, and evaluate a specific crop use.", 5],
    ["SCI_LAUNCH_S1_W05_L3", ["science"], "Science", "LAUNCH", 3, "Assessment of evidence and review", null, false, "Use the trial results to judge a claim. Keep your first score and show a separate response to feedback.", 5],
    ["VOC_BUILD_S1_W05", ["lifeskills"], "Vocational", "BUILD", 1, "A sign in four steps", null, false, "Follow four instructions to make a desk sign, check it and respond to feedback.", 5],
    ["ART_BUILD_S1_W06_P1", ["art-studio"], "Art", "BUILD", 1, "Build a page of evidence", null, false, "I can assemble an arts-log review with evidence from my own piece.", 6],
    ["ART_BUILD_S1_W06_P2", ["art-studio"], "Art", "BUILD", 2, "A review someone else can use", null, false, "I can finish and share a review that another person can follow.", 6],
    ["ART_GROW_S1_W06_P1", ["art-studio"], "Art", "GROW", 1, "Research a move worth borrowing", null, false, "I can research an artist and test one documented technique in an original study.", 6],
    ["ART_GROW_S1_W06_P2", ["art-studio"], "Art", "GROW", 2, "Curate an inspiration page", null, false, "I can present a researched influence and review how it changed my own work.", 6],
    ["BUILD_RE_S1_W06", ["humanities-re"], "RE", "BUILD", 1, "How can I show a caring response?", null, false, "To be able to… make a record of care.", 6],
    ["CAREERS_BUILD_S1_W06", ["x-careers"], "Careers", "BUILD", 1, "Joining in, and my record", null, false, "I can plan a first visit and pick a piece of work that shows a skill.", 6],
    ["CAREERS_LAUNCH_S1_W06", ["x-careers"], "Careers", "LAUNCH", 1, "Work-Experience Reflection: Evidence, Targets & CV Lines", null, false, "Read supervisor placement logs accurately to evidence one workplace strength with figures, pinpoint one specific growth gap with a measurable target, and draft a factual CV line.", 6],
    ["CHALLENGE_ALL_S1_W06", ["lifeskills"], "Challenge", "ALL", 1, "Food, planet and table + my progress", null, false, "To check food-miles origins, lay a three-course place setting, plan carbon-footprint or food-waste reductions and a 5-day packed-lunch budget, and review my tracker progress towards 10 of 14 challenges.", 6],
    ["COMMUNITY_GROW_S1_W06_L1", ["x-community-projects"], "Community Projects", "GROW", 1, "Carry out our contribution", null, false, "Deliver an agreed service or product contribution by confirming who our work helps, carrying out our role safely, checking and improving quality, and keeping prepared work distinct from completed handover.", 6],
    ["COMMUNITY_GROW_S1_W06_L2", ["x-community-projects"], "Community Projects", "GROW", 2, "Complete and record the handover", null, false, "Deliver an agreed service or product to the community via the adult-arranged route, record what actually reached users with a traceable source, and act on real feedback while keeping pending items visible.", 6],
    ["DT_LAUNCH_S1_W06", ["x-dt", "lifeskills"], "Design and technology", "LAUNCH", 1, "How did the sleeve perform?", null, false, "I can finish a card sleeve, test it against its purpose and use evidence to judge one improvement.", 6],
    ["GROW_RE_S1_W06", ["humanities-re"], "RE", "GROW", 1, "Can hope help people when change is hard?", null, false, "To be able to give and defend a respectful response to a question about change.", 6],
    ["HOSP_LAUNCH_S1_W06_L1", ["lifeskills"], "Hospitality", "LAUNCH", 1, "Which standard can I show?", null, false, "I can demonstrate a crew standard, identify a missing piece and improve the record honestly.", 6],
    ["HOSP_LAUNCH_S1_W06_L2", ["lifeskills"], "Hospitality", "LAUNCH", 2, "Close the record and agree the next plan", null, false, "I can check the progress record, total actual time and agree the next café plan with the adult.", 6],
    ["HUM_BUILD_S1_W06", ["humanities-re"], "Humanities", "BUILD", 1, "Two photos tell a change", null, false, "I can record a change with two photos of the same place and a caption for each.", 6],
    ["HUM_GROW_S1_W06", ["humanities-re"], "Humanities", "GROW", 1, "Combining Source Evaluation and Historical Accounts", null, false, "Combine provenance-checked source evaluation with a structured chronological historical account and justify a balanced two-item exhibition choice.", 6],
    ["HUM_LAUNCH_S1_W06", ["humanities-re"], "Humanities", "LAUNCH", 1, "Evaluating Causes and Consequences", null, false, "Construct a structured evaluation of causes and consequences across 20th-century conflict and remembrance, backed by verified dates and an honest evidence limit.", 6],
    ["ICT_LAUNCH_S1_W06", ["x-ict"], "ICT", "LAUNCH", 1, "Brief the desk from real totals", null, false, "I can present a data-and-media product, trace a claim to its source and keep evidence of my own work.", 6],
    ["PSHE_GROW_S1_W06", ["lifeskills"], "PSHE", "GROW", 1, "Integrated Task: Personal Resilience & Online Safety", null, false, "Design a complete response to a combined offline-setback and online-risk brief, meeting stress, mindset, privacy and reporting criteria.", 6],
    ["RSE_LAUNCH_S1_W06", ["x-rse"], "RSE", "LAUNCH", 1, "Staying Safe & Well: Integrated Post-16 Action Task", null, false, "Bring together all six weeks to audit wellbeing and transition load, verify online risks, uphold free ongoing consent and digital privacy, and route to confidential local health and college services.", 6],
    ["RSHE_BUILD_S1_W06", ["x-rshe"], "RSHE", "BUILD", 1, "Showing a Healthy-Relationship Rule", null, false, "Show a healthy-relationship rule clearly using plain words, a made-up scene of what people say and do, and a calm trusted-adult step.", 6],
    ["SCI_BUILD_S1_W06_P1", ["science"], "Science", "BUILD", 1, "Light helps us see", null, false, "Show how light travels from a source, reflects off an object, and enters our eyes so we can see, while recognising dark as the absence of light.", 6],
    ["SCI_BUILD_S1_W06_P2", ["science"], "Science", "BUILD", 2, "Dark means no light", null, false, "To tell dim light from total darkness (no light), explain why we need light to see even after waiting, and plan a fair, safe check for a light leak.", 6],
    ["SCI_GROW_S1_W06_P1", ["science"], "Science", "GROW", 1, "The heart as a double pump", null, false, "Build the full blood route through four chambers, then explain the two pumps and a valve.", 6],
    ["SCI_GROW_S1_W06_P2", ["science"], "Science", "GROW", 2, "Vessels and the heartbeat", null, false, "Link vessel structure and direction to blood flow, then interpret one-minute pulse counts.", 6],
    ["SCI_LAUNCH_S1_W06_L1", ["science"], "Science", "LAUNCH", 1, "Two broad groups of disease", null, false, "Sort fictional disease cases into communicable and non-communicable groups using cause and pathogen clues, and spot when a symptom alone is insufficient.", 6],
    ["SCI_LAUNCH_S1_W06_L2", ["science"], "Science", "LAUNCH", 2, "Pathogens and routes of spread", null, false, "To build a route-and-barrier transmission plan naming the four pathogen groups, matching specific barriers to routes, and stating what the simplified chain model leaves out.", 6],
    ["SCI_LAUNCH_S1_W06_L3", ["science"], "Science", "LAUNCH", 3, "Disease evidence without blame", null, false, "Use group evidence to distinguish risk, cause and symptoms and revise a claim without blaming individuals.", 6],
    ["VOC_BUILD_S1_W06", ["lifeskills"], "Vocational", "BUILD", 1, "Our team and my part", null, false, "Reflect on how our team worked using actual Week 2 or Week 3 records, linking my part and help used to a clue and planning one next step.", 6]
  ].map(([code, routes, subject, pathway, sequence, title, previous, reserve, words, wk]) => ({
    code, routes, subject, pathway, sequence, title, previous, reserve, week: weekLabel(wk), wk,
    href: '/spring-1/' + code + '/index.html', halfTerm: 'Spring 1', outcome: words,
    keywords: ['Spring 1 · ' + subject, weekLabel(wk), 'Week ' + wk, 'Lesson ' + sequence, words, reserve ? 'Reserve' : '']
  }));
  const landed = Math.max(...boards.map(b => b.wk));
  // Keep the Monday week boundary. Only the first teaching day moves.
  const preview = Date.now() < Date.UTC(2027, 0, 5);
  const today = preview ? 1 : Math.floor((Date.now() - Date.UTC(2027, 0, 4)) / 604800000) + 1;
  const current = weekLabel(Math.min(Math.max(today, 1), landed));
  const make = (tag, text, cls) => {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  };
  // A term is a destination, not a search. Only link to terms with real
  // catalogue entries or published boards, preferring the current pathway.
  const terms = ['Autumn 1', 'Autumn 2', 'Spring 1'];
  const springRoutes = {
    'Science': ['science'], 'Art': ['art-studio'], 'Humanities': ['humanities-re'],
    'RE': ['humanities-re', 'x-re'], 'Challenge': ['lifeskills', 'x-challenge'],
    'Hospitality': ['lifeskills', 'x-hospitality'], 'Vocational': ['lifeskills', 'x-vocational'],
    'PSHE': ['lifeskills', 'x-pshe'], 'RSHE': ['x-rshe'], 'Relationships and health': ['x-rse'],
    'Careers': ['x-careers', 'x-careers-weeks'],
    'Community project': ['x-community-projects', 'x-community-weeks'],
    'Design and technology': ['x-dt', 'lifeskills', 'x-design-and-technology'],
    'ICT': ['x-ict', 'x-computing']
  };
  // Only public board fields. Sequence is the lesson number within each teaching week.
  const springTwo = [
    ["HOSP_LAUNCH_S2_W01_L1", "Hospitality", "LAUNCH", 1, "What does lunch for ten cost?", "Cost a garden menu for ten equal portions and check the cost of one portion against the batch.", 1],
    ["SCI_GROW_S2_W01_L1", "Science", "GROW", 1, "What happens to a pulse after movement?", "Compare a pulse before and after movement and explain why it can rise.", 1],
    ["SCI_BUILD_S2_W01_L1", "Science", "BUILD", 1, "What makes light, and what only reflects it", "Sort things into those that make their own light and those that only reflect it, and say how I know.", 1],
    ["SCI_LAUNCH_S2_W01_L1", "Science", "LAUNCH", 1, "How does the body block entry?", "Explain how skin, mucus, cilia and stomach acid help stop pathogens causing infection.", 1],
    ["ART_BUILD_S2_W01_L1", "Art", "BUILD", 1, "Three freeze frames tell a story", "Tell a short story in three freeze frames: beginning, middle and end.", 1],
    ["ART_GROW_S2_W01_L1", "Art", "GROW", 1, "Which three pieces tell the story?", "Choose and share three pieces of art evidence that show a skill, a decision and a change.", 1],
    ["ART_BUILD_S2_W01_L2", "Art", "BUILD", 2, "Read the picture: who is it, what’s happening?", "Read a picture for clues about who is in it and what is happening, then show the next moment as a freeze frame.", 1],
    ["HUM_LAUNCH_S2_W01", "Humanities", "LAUNCH", 1, "Why can slow plates cause sudden shaking?", "Explain how plate movement can cause earthquakes and how a sinking plate can also lead to volcanic activity.", 1],
    ["CAREERS_BUILD_S2_W01", "Careers", "BUILD", 1, "Who does what in our class enterprise", "Match jobs in our class enterprise to what each job needs, and choose a job I can do.", 1],
    ["SCI_GROW_S2_W01_L2", "Science", "GROW", 2, "What can change how the body works?", "Explain how food, sleep, smoking, alcohol and another drug can affect the body.", 1],
    ["RE_BUILD_S2_W01", "RE", "BUILD", 1, "What is a new start?", "Listen to a story about a new start and say what ended, what began and how it felt.", 1],
    ["ICT_LAUNCH_S2_W01", "ICT", "LAUNCH", 1, "Can a costing sheet update itself?", "Build and test a spreadsheet that calculates a menu total, portion cost and practice price from input cells.", 1],
    ["RSHE_BUILD_S2_W01", "RSHE", "BUILD", 1, "Private and public places", "Sort places into private and public, and say what is OK to do in each.", 1],
    ["SCI_LAUNCH_S2_W01_L2", "Science", "LAUNCH", 2, "How does the body recognise a return visitor?", "Explain how different white blood cells defend the body and why a later response to the same antigen can be faster.", 1],
    ["PSHE_GROW_S2_W01", "PSHE", "GROW", 1, "What makes a friendship feel fair?", "Identify features of a positive friendship and explain how an action shows them.", 1],
    ["SCI_BUILD_S2_W01_L2", "Science", "BUILD", 2, "Which surface bounces light best?", "Test surfaces with a torch and put them in order from the best reflector to the worst.", 1],
    ["ART_GROW_S2_W01_L2", "Art", "GROW", 2, "Make the pause count", "Use an earlier piece of evidence to plan and share a short phrase with a steady beat, a pause and a change of space.", 1],
    ["HOSP_LAUNCH_S2_W01_L2", "Hospitality", "LAUNCH", 2, "Can another team use my café plan?", "Finish one café plan page that traces a crop to ten lunches and shows what the team must check before service.", 1],
    ["DT_LAUNCH_S2_W01", "Design and technology", "LAUNCH", 1, "What keeps going wrong at the workbench?", "Identify a user’s problem and design a construction product with features that can be checked against that need.", 1],
    ["RE_GROW_S2_W01", "RE", "GROW", 1, "One action, different reasons", "Reflect on how a belief about the world can guide an act of care.", 1],
    ["HUM_BUILD_S2_W01", "Humanities", "BUILD", 1, "A story about a fair share", "Read a short story, find the part that is not fair and say how it was put right.", 1],
    ["COMMUNITY_GROW_S2_W01", "Community project", "ALL", 1, "Handle money and orders properly", "Take an order, work out the total and the change, and keep a record someone else can check.", 1],
    ["CHALLENGE_ALL_S2_W01", "Challenge", "ALL", 1, "My ten: what’s done, what’s left", "Check which challenges are signed off, work out how many I need to reach ten and choose my next one.", 1],
    ["CAREERS_LAUNCH_S2_W01", "Careers", "LAUNCH", 1, "Whose right and whose responsibility?", "Distinguish a right at work from the employer’s duty and the worker’s responsibility, then identify who can help.", 1],
    ["HUM_GROW_S2_W01", "Humanities", "GROW", 1, "Read two maps of the same place", "Locate a climate zone and a hazard on matching maps and describe a possible effect on people and a place.", 1],
    ["VOC_BUILD_S2_W01", "Vocational", "BUILD", 1, "Jobs, and the tools and clothes they need", "Say what a person does in a job, then match the tools and clothes that job needs and say why.", 1],
    ["SCI_LAUNCH_S2_W01_L3", "Science", "LAUNCH", 3, "What can a vaccine do, and what can an antibiotic treat?", "Explain vaccine memory and the limits of antibiotics, then use supplied disease figures to make a small, accurate infographic.", 1],
    ["HOSP_LAUNCH_S2_W02_L1", "Hospitality", "LAUNCH", 1, "Which orders belong on the prep list?", "Record orders accurately, refer allergy questions to staff and make a checked preparation list for the café.", 2],
    ["SCI_GROW_S2_W02_L1", "Science", "GROW", 1, "How does food reach a muscle?", "Trace glucose from a starchy food through the gut and blood to a working muscle.", 2],
    ["SCI_BUILD_S2_W02_L1", "Science", "BUILD", 1, "Looking after eyes and skin in the Sun", "Say how sunlight can harm eyes and skin, and use a test to choose what protects us.", 2],
    ["SCI_LAUNCH_S2_W02_L1", "Science", "LAUNCH", 1, "Which group has the higher rate?", "Find new cases per 100 people for the same period and explain why a case count alone can mislead.", 2],
    ["ART_BUILD_S2_W02_L1", "Art", "BUILD", 1, "A character from a book walks in", "Use clues from a book to decide how a character walks, stands and moves, then show it.", 2],
    ["ART_GROW_S2_W02_L1", "Art", "GROW", 1, "Which moment changes the story?", "Choose a turning point and devise three moments that show someone finding a way through a change.", 2],
    ["ART_BUILD_S2_W02_L2", "Art", "BUILD", 2, "One line, three voices", "Say or sign one line in three different ways, so that each one shows a different character or feeling.", 2],
    ["HUM_LAUNCH_S2_W02", "Humanities", "LAUNCH", 1, "Track this week’s earthquakes", "Track two earthquake records from the same seven-day map view, compare magnitude and depth and check for an update.", 2],
    ["CAREERS_BUILD_S2_W02", "Careers", "BUILD", 1, "Make a simple product to sell", "Make a simple product by following a sample, and check that it is good enough to sell.", 2],
    ["SCI_GROW_S2_W02_L2", "Science", "GROW", 2, "Where does a drink go?", "Trace how water enters the blood, travels round the body and leaves by different routes.", 2],
    ["RE_BUILD_S2_W02", "RE", "BUILD", 1, "Hope when things change", "Say how a change might make someone feel, and name something that could give them hope.", 2],
    ["ICT_LAUNCH_S2_W02", "ICT", "LAUNCH", 1, "One message, two honest bars", "Build and test a digital infographic that turns the illness D survey into a clear, accurate comparison of rates.", 2],
    ["RSHE_BUILD_S2_W02", "RSHE", "BUILD", 1, "Private and public: talk, photos, messages", "Decide which talk, photos and messages are fine to share and which stay private.", 2],
    ["SCI_LAUNCH_S2_W02_L2", "Science", "LAUNCH", 2, "Does a link prove a cause?", "Compare disease rates in an invented lifestyle survey and explain why the pattern alone cannot establish a cause.", 2],
    ["PSHE_GROW_S2_W02", "PSHE", "GROW", 1, "Can we disagree and still work together?", "Manage an everyday disagreement by listening, stating a need and suggesting a fair next step or a safe pause.", 2],
    ["SCI_BUILD_S2_W02_L2", "Science", "BUILD", 2, "Mirrors: where does the light go?", "Predict where light goes when it hits a mirror, then test it and draw the path.", 2],
    ["ART_GROW_S2_W02_L2", "Art", "GROW", 2, "How will we hear or see the change?", "Build a short piece about overcoming a change using sound, movement or words and a deliberate pause.", 2],
    ["HOSP_LAUNCH_S2_W02_L2", "Hospitality", "LAUNCH", 2, "Is this the right order to hand over?", "Rehearse a service from greeting to handover, checking each ticket against the tray and the staff decision.", 2],
    ["DT_LAUNCH_S2_W02", "Design and technology", "LAUNCH", 1, "What should we use and in what order?", "Choose materials for a small organiser and plan a safe build sequence that preserves the user’s two requirements.", 2],
    ["RE_GROW_S2_W02", "RE", "GROW", 1, "What happens at langar?", "Use the words gurdwara, langar, seva and equality to describe a Sikh practice using evidence.", 2],
    ["HUM_BUILD_S2_W02", "Humanities", "BUILD", 1, "Fair, unfair or just different?", "Decide if something is fair, unfair or just different, and give a reason.", 2],
    ["COMMUNITY_GROW_S2_W02", "Community project", "ALL", 1, "Ask for feedback, and use it", "Ask a partner a clear question about my work, decide what to do with the answer and show what changed.", 2],
    ["CHALLENGE_ALL_S2_W02", "Challenge", "ALL", 1, "Look after clothes, kit and space", "Read a care label, wash a small item by hand in the right order and leave the space ready for the next person.", 2],
    ["CAREERS_LAUNCH_S2_W02", "Careers", "LAUNCH", 1, "Does this payslip add up?", "Read a practice payslip, calculate gross and net pay, and use the figures to raise a clear query.", 2],
    ["HUM_GROW_S2_W02", "Humanities", "GROW", 1, "What changes when a hazard hits?", "Describe how a natural hazard changes a place and explain how that change affects people.", 2],
    ["VOC_BUILD_S2_W02", "Vocational", "BUILD", 1, "Do a simple work task", "Follow a work instruction to pack an order, check it and tell the supervisor it is done.", 2],
    ["SCI_LAUNCH_S2_W02_L3", "Science", "LAUNCH", 3, "Can the reader trust this infographic?", "Create an infographic that compares disease rates fairly and corrects a misleading claim.", 2],
    ["HOSP_LAUNCH_S2_W03_L1", "Hospitality", "LAUNCH", 1, "Café 1 at lunch", "Run a practice sale and check the income, cost and amount left.", 3],
    ["SCI_GROW_S2_W03_L1", "Science", "GROW", 1, "What can two sources tell us about a brisk walk?", "Choose a question about the body and use two printed sources to answer it.", 3],
    ["SCI_BUILD_S2_W03_L1", "Science", "BUILD", 1, "How a shadow is made", "Find out how a shadow is made when something blocks the light, and predict where it will fall.", 3],
    ["SCI_LAUNCH_S2_W03_L1", "Science", "LAUNCH", 1, "How does a leaf make sugar?", "Use a word equation to describe photosynthesis and explain the jobs of light and chlorophyll.", 3],
    ["ART_BUILD_S2_W03_L1", "Art", "BUILD", 1, "Put the scenes in order", "Work with a group to put the scenes of a short drama in an order that makes sense to someone watching.", 3],
    ["ART_GROW_S2_W03_L1", "Art", "GROW", 1, "Beginning, turn, end", "Make a short performance that shows someone finding a way through a change.", 3],
    ["ART_BUILD_S2_W03_L2", "Art", "BUILD", 2, "Props, sound and a shadow screen", "Choose a prop, a sound or a shadow that helps a watcher understand a scene, then test it from where they will sit.", 3],
    ["HUM_LAUNCH_S2_W03", "Humanities", "LAUNCH", 1, "Same size, different harm", "Explain why earthquakes of equal magnitude can affect places differently and choose ways to reduce the harm.", 3],
    ["CAREERS_BUILD_S2_W03", "Careers", "BUILD", 1, "Set a price and choose where to sell", "Work out what a product costs to make, set a fair price and choose a good place to sell it.", 3],
    ["SCI_GROW_S2_W03_L2", "Science", "GROW", 2, "How can we show what we found?", "Present a finding about a brisk walk so someone else can follow the science and check both sources.", 3],
    ["RE_BUILD_S2_W03", "RE", "BUILD", 1, "New starts in two faiths", "Find the idea of a new start in Eid and in baptism, and say one thing that is the same and one that is different.", 3],
    ["ICT_LAUNCH_S2_W03", "ICT", "LAUNCH", 1, "Sort and chart earthquake records", "Sort complete spreadsheet rows and make a labelled depth chart that still matches the original events.", 3],
    ["RSHE_BUILD_S2_W03", "RSHE", "BUILD", 1, "Saying no, and hearing no", "Say no in a clear way, notice when someone else is saying no, and know what to do if a no is not respected.", 3],
    ["SCI_LAUNCH_S2_W03_L2", "Science", "LAUNCH", 2, "Does a nearer lamp change the bubble rate?", "Investigate how lamp distance affects the rate of bubbles from pondweed and explain what the counts can tell us about photosynthesis.", 3],
    ["PSHE_GROW_S2_W03", "PSHE", "GROW", 1, "When someone keeps asking", "Spot peer pressure and help a fictional pupil make a clear choice and get support.", 3],
    ["SCI_BUILD_S2_W03_L2", "Science", "BUILD", 2, "Clear, cloudy or solid: what lets light past?", "Test materials with a torch to find out which ones let light through, which let some through and which block it.", 3],
    ["ART_GROW_S2_W03_L2", "Art", "GROW", 2, "Who does what, and when?", "Share the jobs in a short piece about change, rehearse it and improve a cue.", 3],
    ["HOSP_LAUNCH_S2_W03_L2", "Hospitality", "LAUNCH", 2, "What went well at the café?", "Use takings, costs and feedback to explain what worked and improve how the café advertises its offer.", 3],
    ["DT_LAUNCH_S2_W03", "Design and technology", "LAUNCH", 1, "Make it, adjust it, improve it", "Make a small organiser from a plan, change one part after a trial and test it again for the user.", 3],
    ["RE_GROW_S2_W03", "RE", "GROW", 1, "Fair to people, fair to the planet", "Use values to judge how a choice affects people and the planet, then suggest a fair change.", 3],
    ["HUM_BUILD_S2_W03", "Humanities", "BUILD", 1, "People who stood up for fairness", "Find out what was unfair, what someone did about it and what changed.", 3],
    ["RSE_LAUNCH_S2_W03", "Relationships and health", "LAUNCH", 1, "Conflict, and staying safe in relationships", "Tell the difference between an ordinary disagreement and a pattern of control, and choose a response that keeps people safe.", 3],
    ["COMMUNITY_GROW_S2_W03", "Community project", "ALL", 1, "Link our project to real jobs", "Name something I did in our project, say what skill it used and link it to a real job.", 3],
    ["CHALLENGE_ALL_S2_W03", "Challenge", "ALL", 1, "Cook something and write it up", "Follow a recipe safely, then write it up so that somebody else could make it.", 3],
    ["CAREERS_LAUNCH_S2_W03", "Careers", "LAUNCH", 1, "What am I agreeing to at work?", "Read an invented job offer, explain what the terms mean for each side and ask for clear written details.", 3],
    ["HUM_GROW_S2_W03", "Humanities", "GROW", 1, "What is changing our climate?", "Investigate how people contribute to warming and how it can affect a place and the people there.", 3],
    ["VOC_BUILD_S2_W03", "Vocational", "BUILD", 1, "Get ready for our class enterprise sale", "Set up the stall from a list, check that nothing is missing and practise serving one customer.", 3],
    ["SCI_LAUNCH_S2_W03_L3", "Science", "LAUNCH", 3, "Why does the graph flatten out?", "Plot bubble rate against light intensity and use the shape to explain when light may limit photosynthesis.", 3],
    ["HOSP_LAUNCH_S2_W04_L1", "Hospitality", "LAUNCH", 1, "Plan the charity café", "Use feedback from the first café to decide what to keep, change and drop, then prepare a sign for the charity café.", 4],
    ["SCI_GROW_S2_W04_L1", "Science", "GROW", 1, "How do a mammal and a bird grow up?", "Describe the stages in a mammal’s life and a bird’s life and explain how adults help their young.", 4],
    ["SCI_BUILD_S2_W04_L1", "Science", "BUILD", 1, "Make a shadow bigger or smaller", "Find out what makes a shadow bigger or smaller by moving one thing and measuring.", 4],
    ["SCI_LAUNCH_S2_W04_L1", "Science", "LAUNCH", 1, "How does water reach a leaf?", "Trace water from soil to leaves and distinguish the jobs of root hair cells, xylem and phloem.", 4],
    ["ART_BUILD_S2_W04_L1", "Art", "BUILD", 1, "Rehearse, stop, fix one thing", "Run our short drama, choose one thing to fix and run it again to see if it is better.", 4],
    ["ART_GROW_S2_W04_L1", "Art", "GROW", 1, "Rehearse with a stop list", "Run a short piece, use a stop list to choose one change and run it again to check the effect.", 4],
    ["ART_BUILD_S2_W04_L2", "Art", "BUILD", 2, "Feedback that helps", "Give feedback that helps someone improve their work, and choose one piece of feedback to use.", 4],
    ["HUM_LAUNCH_S2_W04", "Humanities", "LAUNCH", 1, "Same storm, different risk", "Explain how a weather hazard, exposure and vulnerability combine to affect risk in two places.", 4],
    ["CAREERS_BUILD_S2_W04", "Careers", "BUILD", 1, "Run our sale", "Take part in our sale by doing a job well, keeping the tally and sorting out a problem calmly.", 4],
    ["SCI_GROW_S2_W04_L2", "Science", "GROW", 2, "Does every insect have a pupa?", "Describe how a frog and two insects change as they grow and show where a pupa belongs.", 4],
    ["RE_BUILD_S2_W04", "RE", "BUILD", 1, "A quiet, reflective activity", "Take part in a quiet activity, notice what it is like and respect the way other people do it.", 4],
    ["ICT_LAUNCH_S2_W04", "ICT", "LAUNCH", 1, "A feedback form and a tally", "Design a short anonymous café form and turn invented replies into a checked tally and chart the team can use.", 4],
    ["RSHE_BUILD_S2_W04", "RSHE", "BUILD", 1, "My safe network: who I can tell", "Know who I can tell if something worries me, what I could say and what to do if the first person does not help.", 4],
    ["SCI_LAUNCH_S2_W04_L2", "Science", "LAUNCH", 2, "What speeds up transpiration?", "Predict how light, temperature, air movement and humidity affect water loss from leaves and explain a fair comparison.", 4],
    ["PSHE_GROW_S2_W04", "PSHE", "GROW", 1, "Whose space is it?", "Use a neighbourhood agreement to explain a right, a matching responsibility and a fair way to get on.", 4],
    ["SCI_BUILD_S2_W04_L2", "Science", "BUILD", 2, "Record shadow sizes in a table and a chart", "Put shadow measurements in a table, turn them into a bar chart and say what the chart shows.", 4],
    ["ART_GROW_S2_W04_L2", "Art", "GROW", 2, "What did our viewer notice?", "Use feedback from a friendly viewer to refine one moment in a short performance.", 4],
    ["HOSP_LAUNCH_S2_W04_L2", "Hospitality", "LAUNCH", 2, "Can the charity café open on time?", "Make a timed preparation list with a person for each job, a price that covers the stated cost and a safe opening check.", 4],
    ["DT_LAUNCH_S2_W04", "Design and technology", "LAUNCH", 1, "Will the organiser hold up?", "Test an organiser’s strength and finish fairly, then use the evidence to recommend one improvement.", 4],
    ["RE_GROW_S2_W04", "RE", "GROW", 1, "What would you like to ask a visitor?", "Ask a respectful open question and respond thoughtfully to what a visitor says about their beliefs.", 4],
    ["HUM_BUILD_S2_W04", "Humanities", "BUILD", 1, "Ways we care, and our plan to help", "Notice what someone needs, choose a caring action that we can really do and plan who does what.", 4],
    ["COMMUNITY_GROW_S2_W04", "Community project", "ALL", 1, "Record what I did at work", "Fill in a work record that shows what I did, proves it and says what I would do next.", 4],
    ["CHALLENGE_ALL_S2_W04", "Challenge", "ALL", 1, "Look after a place outdoors", "Look after a place outdoors safely, and show the difference that I made.", 4],
    ["CAREERS_LAUNCH_S2_W04", "Careers", "LAUNCH", 1, "Sort out a problem at work and choose evidence", "Respond to a workplace problem and choose one piece of evidence that shows a right, a responsibility and what you did.", 4],
    ["HUM_GROW_S2_W04", "Humanities", "GROW", 1, "Two communities beside a rising river", "Use a grid map and journey figures to compare how two communities respond to more frequent flooding.", 4],
    ["VOC_BUILD_S2_W04", "Vocational", "BUILD", 1, "Asking and answering at work, and my evidence", "Ask and answer questions clearly at work, and choose evidence that shows a work skill.", 4],
    ["SCI_LAUNCH_S2_W04_L3", "Science", "LAUNCH", 3, "What does a potometer measure?", "Explain how guard cells control a pore and use a potometer record to compare rates of water uptake.", 4],
    ["HOSP_LAUNCH_S2_W05_L1", "Hospitality", "LAUNCH", 1, "Charity café at lunch", "Run a practice lunch shift and check the takings with an adult.", 5],
    ["SCI_GROW_S2_W05_L1", "Science", "GROW", 1, "What changes on the way to adulthood?", "Compare how a mammal, a bird, an amphibian and an insect reach adulthood.", 5],
    ["SCI_BUILD_S2_W05_L1", "Science", "BUILD", 1, "Our own fair test", "Plan a fair test about light, carry it out and say what I found.", 5],
    ["SCI_LAUNCH_S2_W05_L1", "Science", "LAUNCH", 1, "What happens as the air gets damper?", "Use a new set of plant readings to explain a pattern and judge what the evidence supports.", 5],
    ["ART_BUILD_S2_W05_L1", "Art", "BUILD", 1, "Show it: live, behind the screen or filmed", "Show our short drama in a way that suits our group, do my job on time and be a good audience.", 5],
    ["ART_GROW_S2_W05_L1", "Art", "GROW", 1, "Our performance, our way", "Perform a short piece about finding another way when something changes.", 5],
    ["ART_BUILD_S2_W05_L2", "Art", "BUILD", 2, "My drama page", "Make one page that shows what I did in our drama, which skill I used and what I would like to try next.", 5],
    ["HUM_LAUNCH_S2_W05", "Humanities", "LAUNCH", 1, "What does our earthquake log show?", "Analyse two earthquake records in a spreadsheet and use them to write a short case report.", 5],
    ["CAREERS_BUILD_S2_W05", "Careers", "BUILD", 1, "Count the takings and look back", "Work out what our sale made, check it against the tally and say what we would do next time.", 5],
    ["SCI_GROW_S2_W05_L2", "Science", "GROW", 2, "What can I show about bodies and life cycles?", "Choose evidence that explains a body process and compares two life cycles.", 5],
    ["RE_BUILD_S2_W05", "RE", "BUILD", 1, "The Easter story and my new start page", "Retell the Easter story in order, say why it gives many Christians hope and share a view of my own with respect.", 5],
    ["ICT_LAUNCH_S2_W05", "ICT", "LAUNCH", 1, "Four slides for Thursday", "Build and check a short slide deck that helps a project audience understand progress and decide what to do next.", 5],
    ["RSHE_BUILD_S2_W05", "RSHE", "BUILD", 1, "Keeping my body safe: show what I know", "Use what I know about private, saying no and safe people to decide what someone should do.", 5],
    ["SCI_LAUNCH_S2_W05_L2", "Science", "LAUNCH", 2, "What can I explain about health and plants?", "Use what you know about health and plants to answer mixed questions and choose evidence.", 5],
    ["PSHE_GROW_S2_W05", "PSHE", "GROW", 1, "Who can help, and what could they do?", "Help an invented pupil make a decision, ask for help and protect a shared right.", 5],
    ["SCI_BUILD_S2_W05_L2", "Science", "BUILD", 2, "What I can show: fossils, soils and light", "Show what I know about fossils, soils and light, and choose the proof that shows it best.", 5],
    ["ART_GROW_S2_W05_L2", "Art", "GROW", 2, "Which moment belongs in my arts log?", "Review a performance and choose evidence of how a skill developed.", 5],
    ["HOSP_LAUNCH_S2_W05_L2", "Hospitality", "LAUNCH", 2, "What did the charity café raise?", "Use income, costs and feedback to explain the result of a café shift.", 5],
    ["DT_LAUNCH_S2_W05", "Design and technology", "LAUNCH", 1, "Cost it, present it, record it", "Cost one product, present the evidence to a listener and review your progress in design and making.", 5],
    ["RE_GROW_S2_W05", "RE", "GROW", 1, "What helps someone try again?", "Reflect on a value and explain how a belief can help someone respond to a setback.", 5],
    ["HUM_BUILD_S2_W05", "Humanities", "BUILD", 1, "Do our caring action and look back", "Do my part in our caring action, find out if it helped and say what I have learned about being fair.", 5],
    ["RSE_LAUNCH_S2_W05", "Relationships and health", "LAUNCH", 1, "First aid in an emergency, and what I know", "Decide how urgent a situation is, choose the right first action and say who should help.", 5],
    ["COMMUNITY_GROW_S2_W05", "Community project", "ALL", 1, "Present our project", "Present our project to an audience in a clear order, with proof, and answer a question about it.", 5],
    ["CHALLENGE_ALL_S2_W05", "Challenge", "ALL", 1, "Show my ten, start the next level", "Check my signed challenges, share one that I am proud of and choose what to do next.", 5]
  ].map(([code, subject, pathway, sequence, title, outcome, wk]) => {
    const week = 'Spring 2 · Week ' + wk;
    return {code, subject, pathway, sequence, title, outcome, wk, week, halfTerm: 'Spring 2',
      routes: springRoutes[subject], href: '/spring-2/?lesson=' + code,
      keywords: [code, subject, week, 'Week ' + wk, 'Lesson ' + sequence, outcome]};
  });

  // The hub and the subject navigation both lead to the weekly list.
  function addSpringTwo(group, slug, preferred) {
    if (!group || group.querySelector('[data-spring-two],[data-view-term="Spring 2"],[data-term-open="unit|Spring 2"]')) return;
    const pool = springTwo.filter(b => b.routes.includes(slug));
    if (!pool.length) return;
    const all = pool.some(b => b.pathway === 'ALL');
    const pathway = preferred && (all || pool.some(b => b.pathway === preferred)) ? preferred :
      hub.PATHWAYS.find(p => pool.some(b => b.pathway === p)) || 'ALL';
    const link = make('a', 'Spring 2');
    link.href = '/Lessons/subject.html?' + new URLSearchParams({subject: slug, pathway, term: 'Spring 2'});
    link.dataset.springTwo = '';
    link.setAttribute('aria-label', 'Spring 2 · ' + (group.closest('.scard')?.querySelector('h3')?.textContent || pool[0].subject));
    if (preferred && pathway !== preferred) link.append(make('small', hub.pathwayLabel(pathway)));
    const later = Array.from(group.children).find(a => a.dataset.termOpen?.startsWith('unit|Summer'));
    group.insertBefore(link, later || null);
  }
  function termLinks(slug, records, preferred) {
    const pool = boards.filter(b => b.routes.includes(slug));
    const links = [];
    for (const term of terms) {
      const available = new Set(records.filter(r => hub.termOf(r) === term).map(r => r._tier || 'ALL'));
      if (term === 'Spring 1') {
        for (const b of pool) available.add(b.pathway);
        if (pool.some(b => b.pathway === 'ALL')) {
          for (const r of records) available.add(r._tier || 'ALL');
        }
        if (slug === 'x-community-projects' && pool.length) available.add('ALL');
      }
      const pathway = [preferred, ...hub.PATHWAYS, 'ALL'].find(p => available.has(p));
      if (!pathway) continue;
      const link = make('a', term);
      link.href = '/Lessons/subject.html?' + new URLSearchParams({subject: slug, pathway, term});
      link.dataset.browseTerm = term;
      if (preferred && preferred !== pathway) {
        link.append(make('small', pathway === 'ALL' ? 'All' : hub.pathwayLabel(pathway)));
      }
      links.push(link);
    }
    return links;
  }

  // Topic links still deliberately narrow the Lifeskills list.
  function subjectLink(slug, pool, topic) {
    const pathway = hub.PATHWAYS.find(k => pool.some(b => b.pathway === k)) || 'ALL';
    const params = new URLSearchParams({subject: slug, pathway});
    if (topic) params.set('q', 'Spring 1 · ' + topic);
    else params.set('term', 'Spring 1');
    const a = make('a', topic || 'Spring 1');
    a.href = '/Lessons/subject.html?' + params;
    if (topic) a.dataset.springTopic = topic;
    return a;
  }

  // Additional subjects are views of the published collections. Keep the
  // original membership, download bindings, and saved item keys intact.
  const views = [
    ['challenge', 'Challenge', 'lifeskills', /\/CHALLENGE_(BUILD|GROW)_A1_|\/(BUILD|GROW)_ASDAN_W15_(Sign_It_Off|Bank_It)/, 'Challenge', 'Choose a challenge and collect evidence of your progress.'],
    ['hospitality', 'Hospitality', 'lifeskills', /\/VOC_LAUNCH_HOSP_A2_/, 'Hospitality', 'Plan a café service, take orders and work with customers.'],
    ['pshe', 'PSHE', 'lifeskills', /^PSHE\/Grow\/Autumn_2_/, 'PSHE', 'Explore feelings, relationships and everyday choices.'],
    ['vocational', 'Vocational', 'lifeskills', /\/VOC_(BUILD|LAUNCH)_A[12]_|\/VISITOR_GROW_A1_/, 'Vocational', 'Practise routines, workplace skills and teamwork.'],
    ['re', 'RE', 'humanities-re', /^Humanities\/Teaching_Packs\/RE_Autumn_/, 'RE', 'Explore beliefs, celebrations and different ways of living.'],
    ['independent-living', 'Independent Living', 'lifeskills', /^Life_Skills\//, null, 'Manage money, plan meals and practise skills for home.'],
    ['enterprise', 'Enterprise', 'lifeskills', /\/ENT_(GROW_A1|A2)_/, null, 'Develop an idea, plan costs and pitch it to a customer.'],
    ['personal-effectiveness', 'Personal Effectiveness', 'lifeskills', /\/PERSONAL_(GROW|LAUNCH)_A1_|\/lessons\/PEQ\/PEQ_W(9|10)_/, null, 'Set goals and plan how to work as a team.'],
    ['creative-arts', 'Creative Arts', 'art-studio', /^Art\/(Build|Grow|Launch)\/.*ART_(BUILD|GROW|LAUNCH)_A[12]_W\d+[^/]*\.html$/, null, 'Explore colour, sound and movement, develop your ideas and share your work.'],
    ['careers-weeks', 'Careers', 'x-careers', /^Careers\/(Build|Launch)\/Autumn_[12]_/, 'Careers'],
    ['community-weeks', 'Community Projects', 'x-community-projects', /^Community_Projects\//, 'Community Projects'],
    ['food-weeks', 'Food', 'x-food', /^Food\/Build\/Autumn_1_/, null],
    ['design-and-technology', 'Design and Technology', 'x-dt', /^DT\/(Build|Launch)\/Autumn_[12]_/, 'Design and technology'],
    ['computing', 'ICT and Computing', 'x-ict', /^ICT\/Teaching_Packs\/GROW_Computing_Autumn2\/|\/lessons\/ICT\/LAUNCH_ICT_A2_/, 'ICT']
  ].map(([key, name, parent, match, spring, intro]) => ({slug: 'x-' + key, name, parent, match, spring, intro}));

  function viewURL(view, term, pathway) {
    const params = new URLSearchParams({subject: view.slug});
    if (term) params.set('term', term);
    if (pathway) params.set('pathway', pathway);
    return '/Lessons/subject.html?' + params;
  }

  // The Autumn 1 teaching pack menus list individual HTML lessons which
  // are not separate rows in resources.json. Keep their reviewed order.
  function packWeeks(view) {
    const result = [];
    function add(unit, pattern, titles, digits = 2) {
      titles.forEach((title, i) => {
        const path = pattern.replaceAll('{week}', String(i + 1).padStart(digits, '0'));
        result.push({term: 'Autumn 1', week: i + 1, pathway: 'GROW', title, path, unit});
      });
    }
    if (view.slug === 'x-careers-weeks') {
      add('Careers', 'Careers/Teaching_Packs/GROW/HTML/GROW_Careers_Aut1_W{week}.html', [
        'Career development: where am I now?',
        'Strengths with evidence',
        'Interests, values and working preferences',
        'Identity, stereotypes and opportunity',
        'Transferable skills and employability evidence',
        'Exploring career families',
        'My career profile and enquiry plan'
      ]);
    }
    if (view.slug === 'x-food-weeks') {
      add('Food', 'GROW_FoodWise/Teaching_Packs/GROW/HTML/GROW_FOOD_W{week}.html', [
        'Safe hands, safe kitchen',
        'Make a snack and drink',
        'Read it, make it',
        'Judge it against the brief'
      ], 1);
    }
    if (view.slug === 'x-pshe') {
      add('PSHE', 'PSHE/Teaching_Packs/GROW/HTML/GROW_PSHE_W{week}.html', [
        'Strengths with evidence', 'Feelings, clues and asking for support', 'Belonging and having a say',
        'Regulation: finding helpful support', 'Trusted help and safe choices', 'Kindness, fairness and boundaries',
        'All About Me: a private celebration of learning'
      ]);
    }
    if (view.slug === 'x-computing') {
      add('ICT', 'ICT/Teaching_Packs/GROW/HTML/GROW_ICT_W{week}.html', [
        'Log on and complete a real task', 'Format a notice for its reader', 'Save, organise and find your files',
        'Build slides that help an audience', 'Enter, check and explain simple data', 'Online risks and a safer digital footprint',
        'A digital identity project with safe choices'
      ]);
      add('Computing', 'ICT/Teaching_Packs/GROW_Computing/Week_{week}/GROW_Week_{week}_Interactive.html', [
        'Get a result', 'Control a character', 'Build the world', 'Make controls reliable',
        'Make a rule work', 'Finish and restart', 'Add one challenge', 'Test and improve'
      ]);
      result.push({term: 'Autumn 2', week: 1, pathway: 'LAUNCH', title: 'Files and personal information',
        path: 'LAUNCH_ASDAN/W7-W12_2026-27/lessons/ICT/LAUNCH_ICT_A2_W01/Public/ICT_LAUNCH_A2_W01.html'});
    }
    return result;
  }

  // The original SUMMIT pack numbers weeks across the half-term break.
  // Its Week 7 closes Autumn 1 and Weeks 8–12 are Autumn 2 Weeks 1–5.
  const autumnLessons = [
    ["x-careers-weeks", "Autumn 1", 7, "LAUNCH", "Careers Self-Audit: What Has Changed and What Comes Next?", "/autumn/careers-summit-a1-w07.html"],
    ["x-careers-weeks", "Autumn 2", 1, "BUILD", "Things I can do", "/autumn/careers-base-a2-w01.html"],
    ["x-challenge", "Autumn 2", 1, "BUILD", "Kindness in Action: Plan What Will Change", "/autumn/challenge-base-a2-w01.html"],
    ["x-challenge", "Autumn 2", 2, "BUILD", "One Goal, Useful Roles", "/autumn/challenge-base-a2-w02.html"],
    ["x-challenge", "Autumn 2", 3, "BUILD", "Kindness That Happens", "/autumn/challenge-base-a2-w03.html"],
    ["x-challenge", "Autumn 2", 4, "BUILD", "Skills Challenge: Make, Practise, Review", "/autumn/challenge-base-a2-w04.html"],
    ["x-challenge", "Autumn 2", 5, "BUILD", "Evidence With a Truth Trail", "/autumn/challenge-base-a2-w05.html"],
    ["x-challenge", "Autumn 2", 6, "BUILD", "Share the Change, Hear the Response", "/autumn/challenge-base-a2-w06.html"],
    ["x-community-weeks", "Autumn 1", 7, "LAUNCH", "Community Project Evidence Check: Claim, Proof & Gap", "/autumn/community-summit-a1-w07.html"],
    ["x-community-weeks", "Autumn 2", 2, "ALL", "Planning our trip to the paintball centre", "/autumn/community-all-a2-w02.html"],
    ["x-enterprise", "Autumn 2", 3, "GROW", "Can our kit station work?", "/autumn/enterprise-track-a2-w03.html"],
    ["x-enterprise", "Autumn 2", 4, "GROW", "My Contribution, Our Team", "/autumn/enterprise-track-a2-w04.html"],
    ["x-enterprise", "Autumn 2", 5, "GROW", "Eco or Sport Purpose Test", "/autumn/enterprise-track-a2-w05.html"],
    ["x-enterprise", "Autumn 2", 6, "GROW", "Share the Project Journey", "/autumn/enterprise-track-a2-w06.html"],
    ["x-hospitality", "Autumn 2", 1, "LAUNCH", "Hospitality Basics: Map the Service", "/autumn/hospitality-summit-a2-w01.html"],
    ["x-hospitality", "Autumn 2", 2, "LAUNCH", "Food Preparation & Presentation: Standard vs Waste", "/autumn/hospitality-summit-a2-w02.html"],
    ["x-hospitality", "Autumn 2", 3, "LAUNCH", "Front of House: Inclusive Customer Service", "/autumn/hospitality-summit-a2-w03.html"],
    ["x-independent-living", "Autumn 1", 7, "LAUNCH", "Independence Evidence Check: Show, Explain & Improve", "/autumn/independent-living-summit-a1-w07.html"],
    ["x-independent-living", "Autumn 2", 1, "LAUNCH", "Food Hygiene: Ready Before We Cook", "/autumn/independent-living-summit-a2-w01.html"],
    ["x-independent-living", "Autumn 2", 2, "LAUNCH", "Prepare a Balanced Meal: Safe, Timed & Low-Waste", "/autumn/independent-living-summit-a2-w02.html"],
    ["x-independent-living", "Autumn 2", 3, "LAUNCH", "Follow & Adapt a Recipe: One Change, No New Risk", "/autumn/independent-living-summit-a2-w03.html"],
    ["x-independent-living", "Autumn 2", 4, "LAUNCH", "Plan a Healthy Week: Balance, Time, Culture & Routine", "/autumn/independent-living-summit-a2-w04.html"],
    ["x-independent-living", "Autumn 2", 5, "LAUNCH", "Budget the Food Shop: Price, Portions & Best Value", "/autumn/independent-living-summit-a2-w05.html"],
    ["x-personal-effectiveness", "Autumn 1", 7, "LAUNCH", "What Makes a Team Effective? Features, Advantages & Challenges", "/autumn/personal-effectiveness-summit-a1-w07.html"],
    ["x-personal-effectiveness", "Autumn 2", 1, "GROW", "Jobs and Routes: What Fits Me?", "/autumn/personal-effectiveness-track-a2-w01.html"],
    ["x-personal-effectiveness", "Autumn 2", 2, "GROW", "Subjects Into Careers", "/autumn/personal-effectiveness-track-a2-w02.html"],
    ["x-personal-effectiveness", "Autumn 2", 3, "GROW", "Try the Job, Test the Fit", "/autumn/personal-effectiveness-track-a2-w03.html"],
    ["x-personal-effectiveness", "Autumn 2", 4, "GROW", "Brief, Check, Handover", "/autumn/personal-effectiveness-track-a2-w04.html"],
    ["x-personal-effectiveness", "Autumn 2", 5, "GROW", "Evidence With My Name On It", "/autumn/personal-effectiveness-track-a2-w05.html"],
    ["x-personal-effectiveness", "Autumn 2", 6, "GROW", "My Future Profile: Now, Next, Maybe", "/autumn/personal-effectiveness-track-a2-w06.html"],
    ["x-personal-effectiveness", "Autumn 2", 7, "GROW", "Profile to portfolio: checking the evidence", "/autumn/personal-effectiveness-track-a2-w07.html"],
    ["x-personal-effectiveness", "Autumn 2", 1, "LAUNCH", "Agree the Team Contract: Goals, Roles & Ground Rules", "/autumn/personal-effectiveness-summit-a2-w01.html"],
    ["x-personal-effectiveness", "Autumn 2", 2, "LAUNCH", "Plan the Team Activity: Barriers, Support & Review", "/autumn/personal-effectiveness-summit-a2-w02.html"],
    ["x-personal-effectiveness", "Autumn 2", 3, "LAUNCH", "Use the Plan: Carry Out the Team Activity", "/autumn/personal-effectiveness-summit-a2-w03.html"],
    ["x-personal-effectiveness", "Autumn 2", 4, "LAUNCH", "Adapt Under Pressure: Manage Barriers & Own My Role", "/autumn/personal-effectiveness-summit-a2-w04.html"],
    ["x-personal-effectiveness", "Autumn 2", 5, "LAUNCH", "Review My Teamwork: Progress, Evidence & Next Action", "/autumn/personal-effectiveness-summit-a2-w05.html"],
    ["x-vocational", "Autumn 1", 7, "LAUNCH", "Vocational Skills Review: Task, Support & Next Skill", "/autumn/vocational-summit-a1-w07.html"]
  ];

  function viewLessons(view) {
    const items = new Map();
    const keep = item => items.set(item.path, item);
    packWeeks(view).forEach(keep);
    for (const [slug, term, week, pathway, title, path] of autumnLessons) {
      if (slug !== view.slug) continue;
      const unit = slug === 'x-hospitality' ? 'Earlier plan' : '';
      keep({term, week, pathway, title, path, unit});
    }
    for (const r of hub.state.rows) {
      if (!view.match.test(r._path)) continue;
      const term = hub.termOf(r);
      const week = hub.weeksOf(r)[0]?.week;
      if (!terms.includes(term) || !week) continue;
      const pathway = r._tier || (r._path.startsWith('ICT/Teaching_Packs/GROW_') ? 'GROW' : 'ALL');
      const evidenceWeek = view.slug === 'x-challenge' && term === 'Autumn 2' && week === 7;
      const row = evidenceWeek ? {...r, displayTitle: pathway === 'BUILD' ?
        'Sign it off: my evidence folder' : 'Bank it: my challenge and the team'} : r;
      keep({term, week, pathway, title: hub.displayTitle(row), path: r._path, row});
    }
    for (const b of boards) {
      if (b.subject !== view.spring && !(view.slug === 'x-community-weeks' && b.routes.includes(view.parent))) continue;
      keep({term: b.halfTerm, week: b.wk, pathway: b.pathway, title: b.title, path: b.href, board: b});
    }
    for (const b of springTwo) {
      if (b.routes.includes(view.slug)) {
        keep({term: b.halfTerm, week: b.wk, pathway: b.pathway, title: b.title, path: b.href, board: b});
      }
    }
    return [...items.values()].sort((a, b) => a.week - b.week ||
      hub.PATHWAYS.indexOf(a.pathway) - hub.PATHWAYS.indexOf(b.pathway) ||
      (a.unit && b.unit ? 0 : a.path.localeCompare(b.path, 'en', {numeric: true})));
  }

  const availableTerms = list => [...terms, 'Spring 2'].filter(t => list.some(item => item.term === t));
  const availablePaths = list => hub.PATHWAYS.filter(p => list.some(item => item.pathway === p));
  function viewTermLink(view, term) {
    const a = make('a', term);
    a.href = viewURL(view, term);
    a.dataset.viewTerm = term;
    if (term === 'Spring 2') a.dataset.springTwo = '';
    a.setAttribute('aria-label', view.name + ' · ' + term);
    return a;
  }

  function addSubjects() {
    if (!cards.children.length || cards.querySelector('[data-subject-view]')) return;
    const native = Array.from(cards.querySelectorAll('.scard[data-card]'));
    const options = native.map(card => [card.querySelector('h3').textContent, card.querySelector('.browse').href]);
    const subjects = [];
    for (const view of views) {
      const parent = native.find(el => el.dataset.card === view.parent);
      const list = viewLessons(view);
      if (!list.length || !parent) continue;
      const group = make('div', null, 'spring-subject-links');
      for (const term of availableTerms(list)) group.append(viewTermLink(view, term));
      if (!view.intro) {
        // Use the combined lists for recovered weeks. Keep Browse, the
        // original URLs and all unaffected term links on these cards.
        const keepTerm = term => view.slug.endsWith('-weeks') &&
          term !== 'Autumn 1' && !(view.slug !== 'x-food-weeks' && term === 'Autumn 2');
        const existing = parent.querySelector('.spring-subject-links');
        if (existing) {
          for (const a of Array.from(group.children)) {
            const original = Array.from(existing.children).find(el => el.dataset.browseTerm === a.dataset.viewTerm);
            if (keepTerm(a.dataset.viewTerm)) {
              a.remove();
              continue;
            }
            a.dataset.browseTerm = a.dataset.viewTerm;
            if (original?.dataset.springHub) a.dataset.springHub = view.parent;
          }
          for (const link of Array.from(existing.children)) {
            if (keepTerm(link.dataset.browseTerm)) group.append(link);
          }
          existing.replaceWith(group);
        }
        const option = options.find(o => o[1] === parent.querySelector('.browse').href);
        if (option) option.splice(0, 2, view.name, viewURL(view));
        continue;
      }
      const article = make('article', null, 'scard subject-view');
      article.dataset.subjectView = view.slug;
      const icon = make('div', null, 'icon');
      icon.innerHTML = hub.ICONS[view.parent] || hub.ICONS.extra;
      const body = make('div', null, 'body');
      const chips = make('div', null, 'chips');
      for (const p of availablePaths(list)) chips.append(make('span', hub.pathwayLabel(p), 'chip tier ' + p));
      if (list.some(i => i.pathway === 'ALL')) chips.append(make('span', 'All pathways', 'chip'));
      const a = make('a', 'Browse ' + view.name + ' →', 'browse');
      a.href = viewURL(view);
      body.append(chips, make('p', view.intro), a, group);
      article.append(icon, make('h3', view.name), body);
      subjects.push(article);
      options.push([view.name, a.href]);
    }
    // Keep the four original subject groups first, then their individual subjects.
    const mainGroup = native.find(card => card.dataset.card === 'lifeskills');
    subjects.sort((a,b) => a.dataset.subjectView.localeCompare(b.dataset.subjectView));
    if (mainGroup) mainGroup.after(...subjects);
    const choice = native.find(card => card.dataset.card === 'x-local-choice');
    if (choice && !choice.querySelector('[data-local-pack]')) {
      const pack = hub.state.rows.find(r => r._card === 'x-local-choice' && r._path.includes('/Autumn_2_2026-27/START_HERE.html'));
      if (pack) {
        const wrap = make('div', null, 'spring-subject-links');
        const a = make('a', 'Autumn 2 · Weeks 1–2');
        a.href = hub.safeHref(pack._path);
        a.dataset.localPack = '';
        wrap.append(a);
        choice.querySelector('.body').append(wrap);
      }
    }
    const count = document.getElementById('count');
    if (count) count.textContent = hub.state.rows.length + ' resources · ' + options.length + ' subjects';
    document.getElementById('subject-finder')?.remove();
    const form = make('form', null, 'subject-finder');
    form.id = 'subject-finder';
    const select = make('select');
    select.id = 'subject-choice';
    const label = make('label', 'Find a subject');
    label.htmlFor = select.id;
    const prompt = make('option', 'Choose a subject');
    prompt.value = '';
    select.append(prompt);
    for (const [name, href] of options.sort((a,b) => a[0].localeCompare(b[0], 'en'))) {
      const opt = make('option', name);
      opt.value = href;
      select.append(opt);
    }
    const go = make('button', 'Open', 'btn');
    go.type = 'submit';
    select.required = true;
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (options.some(option => option[1] === select.value)) location.assign(select.value);
    });
    form.append(label, select, go);
    cards.before(form);
  }

  // These subject URLs use the catalogue's chooser fallback. It is built
  // after the catalogue loads, so the same code works for either load order.
  function openSubject(view, chooser) {
    const list = viewLessons(view);
    if (!list.length) return;
    chooser.replaceChildren();
    chooser.hidden = true;
    document.body.classList.add('individual-subject');
    const params = new URLSearchParams(location.search);
    const offered = availableTerms(list);
    const currentTerm = hub.halfTermWindow(hub.state.spine, hub.today())?.label;
    const selected = [params.get('term'), currentTerm, offered[0]].find(t => offered.includes(t));
    const termItems = list.filter(item => item.term === selected);
    const paths = availablePaths(termItems);
    const requested = hub.pathwayKey(params.get('pathway'));
    const pathway = paths.includes(requested) ? requested : '';
    const active = termItems.filter(i => !pathway || i.pathway === pathway || i.pathway === 'ALL');
    const byId = id => document.getElementById(id);
    document.title = view.name + ' — Lessons — Made by Matt';
    byId('sub-name').textContent = view.name;
    byId('sub-icon').innerHTML = hub.ICONS[view.parent] || hub.ICONS.extra;
    const hospitality = view.slug === 'x-hospitality' && selected === 'Autumn 2';
    byId('lead').textContent = view.intro || {
      'x-dt': 'Explore materials, making and design, week by week.',
      'x-ict': 'Digital skills, programming and practical projects.',
      'x-careers': 'Explore your strengths, job ideas and next steps.',
      'x-community-projects': 'Find a local need, plan a project and show what changed.',
      'x-food': 'Prepare food safely and review what you made.'
    }[view.parent];
    if (hospitality) {
      const vocational = views.find(v => v.slug === 'x-vocational');
      const link = make('a', 'Open Vocational for Weeks 1–3');
      link.href = viewURL(vocational, selected, 'LAUNCH');
      byId('lead').append(' Hospitality starts in Week 4. Weeks 1–3 here show the earlier plan. ', link);
    }
    const nav = byId('term-nav');
    const options = document.querySelector('.subject-options');
    options.before(nav);
    for (const term of offered) {
      const a = viewTermLink(view, term);
      if (selected === term) a.setAttribute('aria-current', 'page');
      if (pathway && list.some(i => i.term === term && i.pathway === pathway)) a.href = viewURL(view, term, pathway);
      nav.append(a);
    }
    const filters = make('nav', null, 'subject-paths');
    filters.setAttribute('aria-label', 'Pathway');
    if (paths.length > 1) {
      for (const p of ['', ...paths]) {
        const a = make('a', p ? hub.pathwayLabel(p) : 'All pathways', 'btn');
        a.href = viewURL(view, selected, p);
        if (pathway === p) a.setAttribute('aria-current', 'page');
        filters.append(a);
      }
      nav.after(filters);
    }
    const suites = byId('suites');
    if (selected === 'Spring 2') suites.append(picker());
    const parent = hub.cardsFromRows(hub.state.rows).find(c => c.slug === view.parent);
    const back = make('a', 'Browse ' + (parent?.name || 'the collection') + ' →');
    back.href = '/Lessons/subject.html?' + new URLSearchParams({subject: view.parent});
    suites.append(back);
    for (const r of hub.state.rows) {
      if (!(view.slug === 'x-pshe' && r._path.startsWith('PSHE/Teaching_Packs/index.html')) &&
          !(view.slug === 'x-computing' && r._path.startsWith('ICT/Teaching_Packs/index.html'))) continue;
      const a = make('a', hub.displayTitle(r));
      a.href = hub.safeHref(r._path);
      suites.append(a);
    }
    suites.hidden = false;
    if (!byId('pack-sheet')) {
      document.body.insertAdjacentHTML('beforeend', hub.packSheetHtml());
      hub.wirePackSheet(document);
    }
    // The unrecognised-subject fallback has no native rows. Keep search
    // local to this view, leaving Save, Recent, Pack and the original URLs intact.
    const search = byId('search');
    const summary = byId('summary');
    search.placeholder = 'Search ' + view.name + ' in ' + selected;
    search.setAttribute('aria-label', search.placeholder);
    search.value = params.get('q') || '';
    function renderView() {
      const query = search.value.trim().toLowerCase();
      const matches = active.filter(item => {
        const hay = [view.name, selected, 'Week ' + item.week, item.title, item.unit, item.board?.code, item.board?.outcome,
          item.row && hub.haystackOf(item.row), hub.pathwayLabel(item.pathway)].join(' ').toLowerCase();
        return query.split(/\s+/).every(word => hay.includes(word));
      });
      const weeks = [...new Set(matches.map(item => item.week))];
      const first = weeks.find(w => params.get('week') === selected + ' · Week ' + w) ||
        (hospitality && weeks.includes(4) ? 4 : weeks[0]);
      summary.textContent = selected + ' · ' + matches.length + (matches.length === 1 ? ' lesson' : ' lessons');
      rows.replaceChildren();
      if (!weeks.length) {
        const clear = make('button', 'Clear search', 'btn');
        clear.type = 'button';
        clear.onclick = () => { search.value = ''; renderView(); search.focus(); };
        rows.append(make('p', 'No matching lessons in this half-term.'), clear);
        return;
      }
      for (const week of weeks) {
        const part = make('details', null, 'subject-week');
        part.open = week === first || !!query;
        const note = hospitality && week < 4 ? ' · Earlier plan' : '';
        const heading = make('summary', selected + ' · Week ' + week + note);
        const items = matches.filter(item => item.week === week);
        heading.append(make('span', items.length + (items.length === 1 ? ' lesson' : ' lessons')));
        const ol = make('ol', null, 'lesson-list');
        for (const item of items) {
          const li = make('li', null, 'lesson-group');
          const label = item.pathway === 'ALL' ? 'All pathways' : hub.pathwayLabel(item.pathway);
          li.append(make('div', [label, item.unit, item.board && 'Lesson ' + item.board.sequence].filter(Boolean).join(' · '), 'lesson-position'));
          const ul = make('ul', null, 'lrows');
          const row = item.row || {title: item.title, desc: item.board?.outcome || '', type: 'lesson',
            _card: view.parent, _tier: item.pathway === 'ALL' ? '' : item.pathway, _path: item.path};
          ul.innerHTML = hub.lessonCard(row, view.parent);
          if (!item.row) ul.querySelector('[data-save]')?.remove();
          if (item.board) ul.querySelector('a.go').dataset.board = item.board.code;
          li.append(ul);
          ol.append(li);
        }
        part.append(heading, ol);
        rows.append(part);
      }
    }
    search.addEventListener('input', e => { e.stopImmediatePropagation(); renderView(); }, true);
    search.addEventListener('keydown', e => {
      if (e.key === 'Escape' && search.value) {
        e.preventDefault();
        search.value = '';
        renderView();
      }
    });
    renderView();
  }

  const chooser = document.getElementById('chooser');
  if (!cards && chooser) {
    const slug = hub.slugForQuery(new URLSearchParams(location.search).get('subject') || '');
    const view = views.find(v => v.slug === slug);
    if (view || !slug) {
      const ready = () => {
        if (chooser.hidden || !hub.state.rows.length) return;
        waiting.disconnect();
        if (view) return openSubject(view, chooser);
        for (const other of views.filter(v => v.intro && viewLessons(v).length)) {
          const link = make('a', other.name);
          link.href = viewURL(other);
          chooser.append(link);
        }
      };
      const waiting = new MutationObserver(ready);
      waiting.observe(chooser, {childList: true});
      ready();
      return;
    }
    const related = views.filter(v => v.parent === slug);
    if (related.length) {
      const links = make('nav', null, 'suites');
      links.setAttribute('aria-label', 'Related subjects');
      for (const v of related) {
        const link = make('a', v.intro ? v.name : 'All ' + v.name + ' weeks →');
        link.href = viewURL(v);
        links.append(link);
      }
      const options = document.querySelector('.subject-options');
      if (related.length === 1) options.before(links);
      else {
        const more = make('details', null, 'browse-options subject-options');
        more.append(make('summary', 'Browse individual subjects'), links);
        options.before(more);
      }
    }
  }

  function addHubLinks() {
    for (const card of cards.querySelectorAll('.scard[data-card]')) {
      const slug = card.dataset.card;
      const body = card.querySelector('.body');
      if (!body || body.querySelector('[data-browse-term]')) continue;
      const links = make('div', null, 'spring-subject-links');
      const records = hub.state.rows.filter(r => r._card === slug);
      for (const link of termLinks(slug, records)) {
        if (link.dataset.browseTerm === 'Spring 1') link.dataset.springHub = slug;
        link.setAttribute('aria-label', card.querySelector('h3').textContent + ' · ' + link.textContent);
        links.append(link);
      }
      if (links.children.length) body.append(links);
      if (slug === 'lifeskills') {
        const topics = make('div', null, 'spring-subject-links spring-topics');
        topics.append(make('strong', 'Spring 1 subjects'));
        for (const topic of ['Challenge', 'Hospitality', 'PSHE', 'Vocational']) {
          const part = boards.filter(b => b.routes.includes(slug) && b.subject === topic);
          if (part.length) topics.append(subjectLink(slug, part, topic));
        }
        body.append(topics);
      }
    }
    addSubjects();
    for (const card of cards.querySelectorAll('.scard[data-card], .scard[data-subject-view]')) {
      addSpringTwo(card.querySelector('.spring-subject-links'), card.dataset.card || card.dataset.subjectView);
    }
  }
  if (cards) {
    new MutationObserver(addHubLinks).observe(cards, {childList: true});
    addHubLinks();
    return;
  }

  const panel = make('section');
  panel.id = 'spring-boards';
  panel.hidden = true;
  panel.setAttribute('aria-labelledby', 'spring-boards-heading');
  tabs.after(panel);

  function linkTo(board) {
    const a = make('a');
    a.dataset.board = board.code;
    a.href = board.href;
    return a;
  }

  // Keep the catalogue's downloads and explicit access to its previous
  // edition on the exact matching card. Never match just by title or week.
  function pairCard(card, board) {
    const prior = card.querySelector('.lrow-acts a.go:not(.lcard-pack):not(.lesson-downloads)');
    const title = card.querySelector('a.lrow-title');
    if (!prior || !title || card.querySelector('a[data-board]')) return;
    const oldURL = new URL(board.previous, document.baseURI).href;
    if (prior.href !== oldURL || title.href !== oldURL) return;
    const open = linkTo(board);
    open.className = 'go';
    open.textContent = 'Open lesson';
    open.setAttribute('aria-label', 'Open lesson · ' + board.title);
    prior.before(open);
    prior.textContent = 'Earlier version';
    prior.setAttribute('aria-label', 'Earlier version · ' + title.textContent);
    prior.classList.add('previous-board');
    title.href = board.href;
    title.title = board.title;
    title.textContent = board.title;
    const outcome = card.querySelector('.lcard-outcome');
    if (outcome) outcome.textContent = hub.relabel(board.outcome);
    for (const a of [open, prior, title]) {
      if (a.closest('.acc-body[hidden]')) a.tabIndex = -1;
    }
    return true;
  }

  // The catalogue re-creates these controls when a filter or a tab changes.
  // Use its own week action for subjects without a previous Week 1 edition.
  function weekButton(weeks, selected) {
    const bar = document.getElementById('sci-weeks');
    if (!bar) return;
    // A previous scheme has a sixth week. Keep the original filter key and resources.
    const older = bar.querySelector('[data-week-filter="Spring 2 · Week 6"]');
    if (older) older.textContent = 'Spring 2 · Week 6 · Earlier collection';
    for (const extra of bar.querySelectorAll('[data-board-week]')) {
      if (!weeks.includes(extra.dataset.weekFilter)) extra.remove();
    }
    const order = label => {
      const n = hub.HALF_TERMS.findIndex(t => label.startsWith(t));
      return label ? (n < 0 ? 99 : n) * 100 + (Number(label.split(' ').pop()) || 0) : -1;
    };
    for (const week of weeks) {
      if (Array.from(bar.children).some(b => b.dataset.weekFilter === week)) continue;
      if (!bar.children.length) {
        const all = make('button', 'All');
        all.type = 'button';
        all.dataset.weekFilter = '';
        all.setAttribute('aria-pressed', String(!selected));
        bar.append(all);
      }
      const b = make('button', week);
      b.type = 'button';
      b.dataset.weekFilter = week;
      b.dataset.boardWeek = '';
      b.setAttribute('aria-pressed', String(selected === week));
      const later = Array.from(bar.children).find(t => order(t.dataset.weekFilter || '') > order(week));
      bar.insertBefore(b, later || null);
    }
    if (weeks.length) bar.hidden = false;
  }

  function picker() {
    const a = make('a', 'All Spring 2 boards →', 'btn');
    a.href = '/spring-2/';
    return a;
  }
  const nav = document.getElementById('term-nav');
  // Show the existing term controls before the featured week and long
  // week picker. Keep a way back from filtered or cross-pathway views.
  if (nav) panel.before(nav);
  function restoreTermLinks(slug, pathway) {
    if (!nav) return;
    const records = hub.state.rows.filter(r => r._card === slug);
    for (const link of termLinks(slug, records, pathway)) {
      const label = link.dataset.browseTerm;
      if (nav.querySelector('[data-term-open="unit|' + label + '"]')) continue;
      const later = Array.from(nav.children).find(el => {
        const other = el.dataset.browseTerm || el.dataset.termOpen?.slice(5);
        return hub.HALF_TERMS.indexOf(other) > hub.HALF_TERMS.indexOf(label);
      });
      nav.insertBefore(link, later || null);
    }
    addSpringTwo(nav, slug, pathway);
  }

  // The catalogue redraws the whole list when opening an Autumn term.
  // Look up the new controls, then reveal a week if none is already open.
  nav?.addEventListener('click', event => {
    const key = event.target.closest('button[data-term-open]')?.dataset.termOpen;
    if (!['unit|Autumn 1', 'unit|Autumn 2'].includes(key)) return;
    requestAnimationFrame(() => {
      const selector = '[data-group="' + key + '"]';
      const group = rows.querySelector(selector);
      if (!group || group.lastElementChild.hidden) return;
      if (!group.querySelector('.teaching-week > button[aria-expanded="true"]')) {
        group.querySelector('.teaching-week > button, .retained-collection > button')?.click();
      }
      const heading = rows.querySelector(selector + ' > button');
      heading?.focus({preventScroll: true});
      heading?.scrollIntoView({block: 'start'});
    });
  });

  // Older links used the search box for Spring. Honour their destination
  // without letting a stale search cancel an Autumn week selection.
  const initial = new URLSearchParams(location.search);
  let landing = initial.get('term');
  let legacy = initial.get('q') === 'Spring 1' && initial.has('pathway');
  document.addEventListener('click', event => {
    const week = event.target.closest('[data-week-filter]')?.dataset.weekFilter;
    if (!week || week.startsWith('Spring 1 · ')) return;
    const p = new URLSearchParams(location.search);
    if (!/^Spring 1 · (Challenge|Hospitality|PSHE|Vocational)$/.test(p.get('q'))) return;
    p.delete('q');
    document.getElementById('search').value = '';
    history.replaceState(history.state, '', location.pathname + '?' + p + location.hash);
  }, true);

  const expanded = new Map();
  let lastView;

  // The subject page replaces the catalogue rows on every filter change.
  // Use its classes and labels even where the catalogue has no Spring group.
  function group(id, label, classes) {
    const section = make('section', null, classes);
    section.dataset.group = id;
    const body = make('div', null, 'acc-body');
    body.id = 'panel-' + hub.slugify(id);
    const button = make('button');
    button.type = 'button';
    button.dataset.toggle = id;
    button.setAttribute('aria-controls', body.id);
    const arrow = make('span', '▾', 'chev');
    arrow.setAttribute('aria-hidden', 'true');
    button.append(arrow, make('span', label), make('span', null, 'n'));
    section.append(button, body);
    return section;
  }

  // Only own the Spring controls. Other terms, downloads, saves and alternative
  // versions still use the catalogue's handlers and survive its redraws.
  function wire(section, count, initial, shortcut) {
    const button = section.firstElementChild;
    const body = button.nextElementSibling;
    const key = section.dataset.group;
    button.querySelector('.n').textContent = count;
    function show(open) {
      expanded.set(key, open);
      button.setAttribute('aria-expanded', String(open));
      if (shortcut) shortcut.setAttribute('aria-pressed', String(open));
      body.hidden = !open;
      for (const el of body.querySelectorAll('button,a[href]')) {
        if (el.closest('.acc-body[hidden]')) el.tabIndex = -1;
        else if (el.tabIndex === -1) el.removeAttribute('tabindex');
      }
    }
    show(expanded.get(key) ?? initial);
    button.addEventListener('click', event => {
      event.stopPropagation();
      show(body.hidden);
    });
    if (shortcut) shortcut.addEventListener('click', event => {
      event.stopPropagation();
      show(true);
      button.focus({preventScroll: true});
      button.scrollIntoView({block: 'start'});
    });
  }

  function lesson(board, slug) {
    const item = make('li', null, 'lesson-group');
    item.dataset.lessonIdentity = board.href;
    const list = make('ul', null, 'lrows');
    // Use the catalogue's own accessible card, with no save action for a
    // Site-only URL that the Lessons saved-items registry cannot resolve.
    const record = {title: board.title, desc: board.outcome, type: 'lesson',
      _path: board.href, _tier: board.pathway === 'ALL' ? '' : board.pathway, _card: slug};
    list.innerHTML = hub.lessonCard(record, slug);
    list.querySelector('[data-save]')?.remove();
    list.querySelector('a.go').dataset.board = board.code;
    item.append(make('div', null, 'lesson-position'), list);
    return item;
  }

  function insertTerm(slug, matches, filtered) {
    if (!matches.length || !nav) return;
    const label = matches[0].halfTerm;
    const termId = 'unit|' + label;
    let term = rows.querySelector('[data-group="' + termId + '"]');
    let shortcut = nav.querySelector('[data-term-open="' + termId + '"]');
    if (!term) {
      term = group(termId, label, 'acc term-group');
      shortcut = make('button', label);
      shortcut.type = 'button';
      shortcut.dataset.termOpen = termId;
      const later = el => {
        const rank = hub.HALF_TERMS.indexOf((el.dataset.group || el.dataset.termOpen || '').slice(5));
        return rank < 0 || rank > hub.HALF_TERMS.indexOf(label);
      };
      nav.insertBefore(shortcut, Array.from(nav.children).find(later) || null);
      rows.querySelector(':scope > p.status')?.remove();
      rows.insertBefore(term, Array.from(rows.children).find(later) || null);
    }
    const body = term.lastElementChild;
    const catalogue = new Map(Array.from(body.querySelectorAll('.lrow[data-resource-path]'),
      el => [el.dataset.resourcePath, el]));
    const weeks = Array.from(new Set(matches.map(b => b.week)));
    const when = hub.halfTermWindow(hub.state.spine, hub.today());
    const weekNumber = when?.label === label ? Math.floor((Date.parse(hub.today()) - Date.parse(when.start)) / 604800000) + 1 : 1;
    const preferred = label === 'Spring 1' ? current : label + ' · Week ' + Math.max(1, Math.min(weekNumber, 5));
    const first = weeks.includes(preferred) ? preferred : weeks[0];
    const open = filtered || when?.label === label || rows.children.length === 1;
    const nativeOpen = term.firstElementChild.getAttribute('aria-expanded') === 'true';
    let added = 0;
    for (const week of weeks) {
      const id = 'week|' + termId + '|' + week;
      const items = matches.filter(b => b.week === week);
      let part = Array.from(body.children).find(el => el.dataset.group === id);
      if (!part) {
        part = group(id, week, 'week-group teaching-week');
        const after = Array.from(body.children).find(el => {
          const key = el.dataset.group || '';
          return !key.startsWith('week|' + termId + '|' + label + ' · Week ') ||
            Number(key.split(' ').pop()) > items[0].wk;
        });
        body.insertBefore(part, after || null);
      }
      const content = part.lastElementChild;
      const original = content.querySelector(':scope > .lesson-list');
      const list = make('ol', null, 'lesson-list');
      for (const board of items) {
        const card = catalogue.get(board.previous);
        let item;
        if (card && original?.contains(card) && pairCard(card, board)) {
          item = card.closest('.lesson-group');
        } else {
          item = lesson(board, slug);
          added++;
        }
        const number = board.reserve ? 'Reserve' : 'Lesson ' + board.sequence;
        item.querySelector('.lesson-position').textContent = board.subject + ' · ' + number +
          (board.pathway === 'ALL' ? ' · All pathways' : '');
        list.append(item);
      }
      if (original?.children.length) {
        const extra = make('details', null, 'spring-other');
        extra.append(make('summary', 'Other lessons and downloads'), original);
        content.append(extra);
      } else original?.remove();
      content.prepend(list);
      wire(part, items.length, week === first);
    }
    if (label === 'Spring 2') body.append(picker());
    wire(term, matches.length, open || nativeOpen, shortcut);
    const summary = document.getElementById('summary');
    const status = document.getElementById('status');
    if (added && summary) {
      const message = added + ' ' + label + (added === 1 ? ' board' : ' boards');
      const other = Array.from(rows.querySelectorAll('.lrow')).some(el => !el.querySelector('a.go[data-board]') ||
        el.closest('.term-group') !== term);
      if (!other) {
        summary.textContent = message;
        if (status?.firstChild?.nodeType === 3) status.firstChild.nodeValue = 'Showing ' + message + '. ';
      } else {
        summary.append(' · Plus ' + message);
        if (status?.firstChild?.nodeType === 3) status.firstChild.nodeValue += 'Plus ' + message + '. ';
      }
      const rescue = document.getElementById('search-rescue');
      if (rescue) rescue.hidden = true;
    }
    return shortcut;
  }

  function render() {
    const active = tabs.querySelector('[data-pathway][aria-selected="true"]');
    panel.hidden = true;
    panel.replaceChildren();
    if (!active) return;
    const pathway = active.dataset.pathway;
    const p = new URLSearchParams(location.search);
    const slug = hub.slugForQuery(p.get('subject') || '');
    const view = location.search + '|' + pathway;
    if (view !== lastView) {
      const keepSpring = lastView && !lastView.endsWith('|' + pathway) && expanded.get('unit|Spring 2');
      expanded.clear();
      if (keepSpring) expanded.set('unit|Spring 2', true);
      lastView = view;
    }
    const subject = boards.filter(b => b.routes.includes(slug));
    const next = springTwo.filter(b => b.routes.includes(slug) &&
      (b.pathway === pathway || b.pathway === 'ALL'));
    // The catalogue's All tab holds unassigned resources. Community's
    // Autumn 2 sequence lives there, so keep its TRACK follow-on visible.
    const community = slug === 'x-community-projects' && pathway === 'ALL';
    const pool = subject.filter(b => b.pathway === pathway || b.pathway === 'ALL' ||
      (community && b.pathway === 'GROW'));
    const selected = p.get('week');
    weekButton(Array.from(new Set([...pool, ...next].map(b => b.week))), selected);
    if (p.get('format') && p.get('format') !== 'html') return;
    if (!p.get('unit') && !p.get('strand')) {
      const eligible = next.filter(b => !selected || b.week === selected);
      insertTerm(slug, hub.searchFilter(eligible, p.get('q') || ''), !!(selected || p.get('q')));
    }
    if (!subject.length) return;
    if (!pool.length && !['week','unit','strand','q'].some(k => p.get(k))) {
      const options = make('div', null, 'spring-subject-links');
      for (const pw of hub.PATHWAYS) {
        const available = subject.filter(b => b.pathway === pw);
        if (!available.length) continue;
        const a = subjectLink(slug, available);
        a.textContent = 'Spring 1 · ' + hub.pathwayLabel(pw) + ' →';
        options.append(a);
      }
      panel.append(options);
      panel.removeAttribute('aria-labelledby');
      panel.hidden = false;
      return;
    }
    const eligible = pool.filter(b => {
      if (selected && b.week !== selected) return false;
      if (!p.get('unit') && !p.get('strand')) return true;
      const old = b.previous && hub.state.rows.find(r => r._path === b.previous);
      return (!p.get('unit') || old?.unit === p.get('unit')) &&
        (!p.get('strand') || old?.strand === p.get('strand'));
    });
    const matches = hub.searchFilter(eligible, p.get('q') || '');
    if (!matches.length) return;
    const shortcut = insertTerm(slug, matches, !!(selected || p.get('q') || p.get('unit') || p.get('strand')));
    if (community && !selected && !p.get('q')) return;
    const week = matches.some(b => b.week === current) ? current : matches[0].week;
    const heading = make('h2', week);
    heading.id = 'spring-boards-heading';
    const label = community ? hub.pathwayLabel('GROW') : pathway === 'ALL' ? 'All pathways' : hub.pathwayLabel(pathway);
    heading.append(make('span', label + ' · Full lesson boards'));
    const list = make('div', null, 'spring-links');
    for (const board of matches.filter(b => b.week === week)) {
      const a = linkTo(board);
      const marker = board.reserve ? 'Reserve' : board.pathway === 'ALL' ? 'All pathways' : 'Lesson ' + board.sequence;
      a.append(make('span', board.subject + ' · ' + marker), make('strong', board.title));
      const arrow = make('b', '→');
      arrow.setAttribute('aria-hidden', 'true');
      a.append(arrow);
      list.append(a);
    }
    panel.setAttribute('aria-labelledby', heading.id);
    panel.append(heading);
    if (week === weekLabel(1)) panel.append(make('p', 'Monday 4 January is staff training. Teaching starts Tuesday 5 January 2027.'));
    panel.append(list);
    if (shortcut && matches.some(b => b.week !== week)) {
      const jump = make('button', 'Browse Spring 1 weeks ↓', 'spring-browse');
      jump.type = 'button';
      jump.addEventListener('click', () => shortcut.click());
      panel.append(jump);
    }
    panel.hidden = false;
  }

  const observer = new MutationObserver(update);
  function update() {
    observer.disconnect();
    try {
      const active = tabs.querySelector('[data-pathway][aria-selected="true"]');
      if (!active) return;
      const p = new URLSearchParams(location.search);
      if (legacy) {
        legacy = false;
        if (!p.has('week')) landing = 'Spring 1';
        const search = document.getElementById('search');
        search.value = '';
        search.dispatchEvent(new Event('input', {bubbles: true}));
      }
      render();
      const slug = hub.slugForQuery(p.get('subject') || '');
      restoreTermLinks(slug, active.dataset.pathway);
      if (terms.includes(landing) || landing === 'Spring 2') {
        const target = nav?.querySelector('[data-term-open="unit|' + landing + '"]');
        landing = null;
        if (target) queueMicrotask(() => target.click());
      }
    } finally { observer.observe(rows, {childList: true}); }
  }
  update();
})();
