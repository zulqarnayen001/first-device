/* The track "Industrial connectivity, associate level": one source for the home page, the design page and the PDFs.
   Written by Zulqar Nayen. Times and formats for the planned modules are a proposal, not a commitment.

   TRACK.modules        the six modules (copy from COPY_PAGES.md A2)
   TRACK.personas       the three learners (A3)
   TRACK.paths          per persona, each module's status (required | recommended | skip) and the one-line reason (A3)
   TRACK.modality       the format table (A4)
   TRACK.manifest       which document uses which server-screen labels (A8). make_pdfs.py checks it against the sources.
   TRACK.rates          the illustrative effort rates for the release-impact estimate, in minutes (A8)
   TRACK.build          illustrative design-and-build effort per module, in person-days (design page, plan for the track) */
window.TRACK = {
  name: 'Industrial connectivity, associate level',
  built: 2,

  modules: [
    { n: 1, title: 'What a connectivity server does', status: 'planned', format: 'Short video with a two-question check', short: 'Short video', min: 12,
      objective: 'Describe the path a value takes from a machine to the software that uses it, and say what a channel, a device and a tag each stand for.',
      why: 'It\'s a concept, and it rarely changes. A short video is quick to take and quick to keep current.',
      student: 'Captioned video with a transcript (HTML), a one-page summary (PDF)',
      instructor: 'None. It\'s self-paced.',
      system: 'None',
      current: 'Low. The film in Module 2 already holds the diagrams, so this module reuses them.' },
    { n: 2, title: 'Connect your first device', status: 'built', format: 'eLearning with coached practice, a lab on your own and a module check', short: 'eLearning and labs', min: 25,
      objective: 'Given a machine\'s register map, the site\'s network sheet and sight of the machine\'s panel, connect the machine and hand over only tags that read Good and match the panel.',
      why: 'The steps have one right order the first time, so a coach helps. The faults have many causes, so the second half is a lab with no prompts.',
      student: 'The lesson (HTML), the film (video), a job aid and a lab guide (PDF)',
      instructor: 'A guide and slides for running it as a 60-minute virtual class, and an instructor console that injects faults',
      system: 'Three simulated controllers on one line',
      current: 'Medium. Three screen labels are used. The practice is the live sample system, so there are no screenshots to retake.' },
    { n: 3, title: 'Tags that scale: groups, scaling and scan rates', status: 'planned', format: 'Self-guided hands-on lab with a lab guide', short: 'Self-guided lab', min: 40,
      objective: 'Organize forty tags from one machine into groups, apply scaling so values arrive in engineering units, and choose scan rates by how quickly each value changes.',
      why: 'By now the learner knows the screens. They need time on the tools, at their own pace, with a guide that sets a goal and doesn\'t give the answer.',
      student: 'A lab guide (PDF), the sample system with a fourth machine (HTML)',
      instructor: 'A marking sheet for the lab',
      system: 'The same line, plus a machine with forty signals',
      current: 'Medium. Scaling screens change more often than concepts do.' },
    { n: 4, title: 'Serving data to clients securely', status: 'planned', format: 'Instructor-led, virtual, with a lab', short: 'Virtual class', min: 90,
      objective: 'Publish tags to a client over a secured connection, choose a security policy for the site, and trust a client\'s certificate.',
      why: 'Security choices depend on the site. People need to ask "what about our firewall?", and an instructor can break things on purpose and talk it through.',
      student: 'A lab guide (PDF), a recording of the class',
      instructor: 'An instructor guide, slides with notes, and faults to inject',
      system: 'Adds a simulated client and a certificate store',
      current: 'High. Security settings change with most releases, so this one is reviewed at every release.' },
    { n: 5, title: 'Troubleshooting from the event log', status: 'planned', format: 'Scenario-based eLearning with a fault lab', short: 'Scenarios', min: 30,
      objective: 'Given a symptom on site, find the cause from the pattern of quality, the event log and the device\'s diagnostics.',
      why: 'Diagnosis is judgment. Scenarios with a person waiting teach it better than a list of error messages.',
      student: 'Four scenarios (HTML), a troubleshooting job aid (PDF)',
      instructor: 'The same faults for use in a live class',
      system: 'The instructor console\'s faults, offered as self-serve scenarios',
      current: 'Medium. It reuses Module 2\'s sample system, so the two are maintained together.' },
    { n: 6, title: 'Associate exam', status: 'planned', format: 'Exam: questions and hands-on tasks', short: 'Exam', min: 75,
      objective: 'Show, without help, that you can connect, verify and diagnose a device.',
      why: 'A certificate has to mean the person can do the job. Knowing and doing are scored separately.',
      student: 'A candidate guide and a practice check (PDF and HTML)',
      instructor: 'A blueprint, an item bank and a marking guide',
      system: 'The exam\'s own machines, not seen before',
      current: 'High. Items are tagged with the screens they mention, so a release shows which items to review.' }
  ],

  personas: [
    { id: 'partner', name: 'Partner applications engineer', short: 'the partner applications engineer',
      desc: 'New at a system integrator. Sets up this software at a different plant every few weeks.',
      knows: 'General networking and some controls.',
      needs: 'A habit that works on every site, and the associate certificate their employer needs for partner status.' },
    { id: 'tech', name: 'Plant controls technician', short: 'the plant controls technician',
      desc: 'Looks after one plant\'s machines and has just been given the connectivity server too.',
      knows: 'Controllers and registers, in depth.',
      needs: 'The server\'s vocabulary and screens, and how to tell a server fault from a machine fault.' },
    { id: 'data', name: 'Data engineer', short: 'the data engineer',
      desc: 'Works on the plant\'s historian, reports and cloud tools. Uses the tags, and doesn\'t create them.',
      knows: 'Databases and data quality.',
      needs: 'Enough to read a tag list, to know what Good means, and to ask the controls team the right question.' }
  ],
  builtFor: 'partner',

  paths: {
    partner: [
      ['required', 'the vocabulary every later module uses'],
      ['required', 'the core habit'],
      ['required', 'every site has hundreds of tags'],
      ['required', 'partners are asked to secure what they install'],
      ['required', 'most site visits are troubleshooting'],
      ['required', 'partner status depends on it'] ],
    tech: [
      ['recommended', 'you know registers already, so skim it for the server\'s terms'],
      ['required', 'the server side is new to you'],
      ['required', 'you\'ll maintain these tags for years'],
      ['recommended', 'IT usually owns certificates, and you\'ll be asked to help'],
      ['required', 'you\'re the first call when a number looks wrong'],
      ['recommended', 'useful, and not required for your role'] ],
    data: [
      ['required', 'it explains where your data comes from'],
      ['recommended', 'take Watch and the module check, and skip the labs if time is short'],
      ['skip', 'the controls team owns scaling and scan rates'],
      ['required', 'you connect the clients'],
      ['recommended', 'so you can read quality and the log before you raise a ticket'],
      ['skip', 'it certifies people who configure the server'] ]
  },
  statusWords: { required: 'Required', recommended: 'Recommended', skip: 'Skip' },

  modality: [
    ['Explain an idea that rarely changes', 'A short captioned video', 'It\'s quick to take, and it stays current for years.'],
    ['Follow a procedure the first time, in the right order', 'Coached practice in the sample system', 'A coach catches the first mistakes. Steps complete when the result is right, so there\'s more than one way to get there.'],
    ['Diagnose a fault that has many possible causes', 'A lab in the sample system, alone', 'There\'s no click path to memorize. The learner has to read the symptoms.'],
    ['Make a call while someone is waiting for an answer', 'A short scenario inside the lab', 'The pressure comes from a person, the way it does on site.'],
    ['Make security choices that depend on the site', 'A virtual class with an instructor and a lab', 'People need to ask about their own network, and the instructor can break things on purpose.'],
    ['Prove it for a certificate', 'An exam with questions and hands-on tasks', 'Knowing and doing are scored separately.'],
    ['Remember it on site three weeks later', 'A one-page job aid', 'It\'s what stays open on the bench.']
  ],

  /* Which document uses which labels from the server's screens. 'all' = regenerated from the script, so any change counts.
     Checked against docs/src/*.html by tools/make_pdfs.py (it reports any difference). */
  manifest: [
    { id: 'jobaid',      name: 'Job aid',            file: 'docs/Good-quality-wrong-number-job-aid.pdf',            labels: ['eventLog', 'unitId'] },
    { id: 'labguide',    name: 'Lab guide',          file: 'docs/Good-quality-wrong-number-lab-guide.pdf',          labels: ['testClient', 'eventLog', 'unitId'] },
    { id: 'instructor',  name: 'Instructor guide',   file: 'docs/Good-quality-wrong-number-instructor-guide.pdf',   labels: ['testClient', 'eventLog', 'unitId'] },
    { id: 'slides',      name: 'Slides with notes',  file: 'docs/Good-quality-wrong-number-instructor-slides.pdf',  labels: ['testClient', 'unitId'] },
    { id: 'storyboard',  name: 'Storyboard',         file: 'docs/Good-quality-wrong-number-storyboard.pdf',         labels: 'all' },
    { id: 'blueprint',   name: 'Exam blueprint',     file: 'docs/Good-quality-wrong-number-exam-blueprint.pdf',     labels: [] },
    { id: 'measurement', name: 'Measurement plan',   file: 'docs/Good-quality-wrong-number-measurement-plan.pdf',   labels: [] }
  ],

  /* Illustrative rates, in minutes. Replace with the team's own numbers after the first two releases. */
  rates: { onScreen: 0, spoken: 10, pdf: 15, screenshot: 0, review: 60 },

  /* Illustrative design-and-build effort per module, in person-days, for the plan on the design page. */
  build: { 1: 5, 2: 12, 3: 6, 4: 8, 5: 8, 6: 15, system: 15 }
};
