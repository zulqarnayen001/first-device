/* Every spoken and on-screen line in the lesson "Good quality, wrong number", word for word.
   Written by Zulqar Nayen. Edit wording here only. Captions, the coach card, the transcript, the storyboard and the
   release-impact report all read from this file.

   Spoken sections: the key is also the voice clip's file name, audio/<id>.mp3 (played only when listed in audio/manifest.js).
     FILM     the narrator in Watch (f1 to f5, w1 to w8), plus Marisol on camera (m_hook)
     COACH    Marisol Vega in Try (t_intro, t1 to t14, feedback lines), and her Do lines (d_intro, d_done_good, d_done_poor)
     OWEN     Owen Tully's messages in Do
     OUTCOME  the narrator on the "Six o'clock" screen in Do
   On-screen sections (no voice): PEOPLE, WATCH, TRY, DO, CHECK, PREDICT, REFS.

   [[key]] is a label from the server's own screens (see LABELS). It is swapped for the current release's wording when the
   line is shown, so a renamed screen changes one entry in LABELS and nothing here. A spoken line that contains a [[key]]
   needs a new recording when that label changes; the release-impact report on the home page lists those lines. */

window.LABELS = {
  current: 'r1',
  r1: { name: 'Release 8.0', testClient: 'Test client', eventLog: 'Event log', unitId: 'Unit ID', wordOrder: 'Word order', compare: 'Compare with panel' },
  r2: { name: 'Release 8.1', testClient: 'Data monitor', eventLog: 'Diagnostics log', unitId: 'Station ID', wordOrder: 'Word order', compare: 'Compare with panel' }
};

window.LINES = {

  PEOPLE: {
    you:     { name: 'You', role: 'Applications engineer in your first month at Kestrel Integration, the company that connects Marlow Creek\'s machines to its software.' },
    marisol: { name: 'Marisol Vega', role: 'Senior integration engineer at Kestrel Integration. She is your coach for the first device.' },
    owen:    { name: 'Owen Tully', role: 'Day-shift production supervisor at Marlow Creek Beverages. He runs the plant from the numbers on the morning board.' },
    hana:    { name: 'Hana Sato', role: 'Controls technician at Marlow Creek. She looks after the machines\' controllers and sent you the register map.' }
  },

  /* ------------------------------------------------ WATCH ------------------------------------------------ */
  FILM: {
    f1: "It's ten past five in the morning at Marlow Creek Beverages, six years ago. Line 1 has been filling apple juice all night.",
    f2: "Owen Tully runs the day shift. Before it starts, he reads the morning board. Fill temperature on Line 1 says eighty-eight degrees, with a green Good beside it.",
    f3: "Hot-filled juice has to go into the bottle at eighty-five degrees or more, so eighty-eight looks fine. It has also been exactly eighty-eight for nine hours.",
    f4: "Hana Sato, the controls technician, is on her walk-round when she looks at the filler's own panel. It says seventy-nine point four.",
    f5: "Nothing was offline, and nobody ignored an alarm. The board was reading the setpoint, the temperature the filler was told to hold, and not the temperature of the juice. Everything Line 1 filled overnight went on hold.",
    m_hook: "I'm Marisol Vega, and I set that tag up. It was my second job as an integrator. Every tag said Good, so I packed up and went home. Today you're connecting Filler 3 at the same plant, and I'll show you the check I skipped.",
    w1: "Here's the path a number takes. The filler is run by a controller called a PLC, a programmable logic controller. The PLC keeps its values in numbered slots called registers.",
    w2: "Practice Connect is the connectivity server. It asks the PLC for those registers over and over, and hands the values to anything that needs them, like Owen's board.",
    w3: "You describe that path in three levels. A channel is the protocol you'll speak. A device is one controller on that channel. A tag is one value you want from it.",
    w4: "The PLC's maker gives you a register map. Each row has the register number, the data type and the units. A tag is one row of that map, typed into the server.",
    w5: "One register holds sixteen bits. This filler stores each temperature as a thirty-two-bit number, so it takes two registers side by side. The map says which half comes first, and makers don't agree on that.",
    w6: "When a tag is running, the server shows you three things: its value, its quality, and the time of the last update.",
    w7: "Quality answers one question. Did the read work? Good means the server reached the PLC and got a value back from that address. It can't tell you whether that address holds the number you meant.",
    w8: "So every tag gets one more check before you hand it over. Compare it with the machine's own panel, and watch the two move together. Now you try it, on Filler 3."
  },

  WATCH: {
    title: 'Watch: why a healthy-looking number went wrong',
    chapters: [
      { id: 'story', label: 'Line 1, six years ago', beats: ['f1', 'f2', 'f3', 'f4', 'f5', 'm_hook'] },
      { id: 'path',  label: 'How a number gets to the board', beats: ['w1', 'w2', 'w3', 'w4', 'w5'] },
      { id: 'check', label: 'What Good does and doesn\'t mean', beats: ['w6', 'w7', 'w8'] }
    ],
    board: { tile: 'Line 1 fill temperature', value: '88.0 °C', quality: 'Good', since: 'Unchanged for 9 hours' },
    panel: { label: 'Filler 1 panel', sp: 'Setpoint 88.0 °C', pv: 'Actual 79.4 °C' },
    hold: 'On hold: everything Line 1 filled overnight',
    path: ['Filler', 'PLC registers', 'Channel', 'Device', 'Tag', 'Owen\'s board'],
    levels: [
      { term: 'Channel', plain: 'The protocol you speak, for example Modbus TCP.' },
      { term: 'Device', plain: 'One controller on that channel, found by its IP address, port and [[unitId]].' },
      { term: 'Tag', plain: 'One value you want: an address, a data type and how often to read it.' }
    ],
    quality: 'Good means the read worked. It doesn\'t mean the number is the one you meant.',
    end: 'Next: connect Filler 3 with Marisol.'
  },

  /* ------------------------------------------------ TRY ------------------------------------------------ */
  COACH: {
    t_intro: "Morning. Filler 3 is new, and Owen wants it on the board before the six o'clock shift. Hana has sent the register map and the site sheet, and they're under Your references. We'll do the first tags together. I'll talk you through it, and you can turn my voice off if you'd rather read.",
    t1: "Everything starts with a channel. It tells the server which protocol to speak. Filler 3 speaks Modbus TCP, so add a channel and pick that driver.",
    t2: "Now the device, which is the filler's controller. The site sheet has its IP address, its port and its [[unitId]]. Open Your references, find Filler 3, and copy all three in.",
    t2_bad: "Check that against the site sheet. One of those three values doesn't match Filler 3's row.",
    t3: "Start with an easy one, the line speed. On the register map it's register 40001, an unsigned sixteen-bit number. This server calls that data type Word. Add the tag.",
    t3_bad: "Have another look at the line speed row on the map. The address is 40001 and the data type is Word.",
    t4: "Now open the [[testClient]]. That's where you watch a tag live.",
    q1_ok: "That's all it means. The read worked. Whether it's the number you wanted is a separate check, and that's your next step.",
    q1_no: "Not yet. Good only means the server got a value back from that register. A wrong address or the wrong data type can still come back Good.",
    t5: "So check it. Select [[compare]] on the line speed row. You'll see the tag beside the filler's own panel. If they match and they move together, mark it verified.",
    q2_ok: "Yes. The board needs the measurement. A setpoint only changes when someone changes the recipe, which is how a number can look healthy for nine hours and still be wrong.",
    q2_no: "Think about what Owen needs to see, which is how hot the juice is right now. That's the measured value, PV. The setpoint is only the target, and it would sit on the same number all night.",
    t6: "Add the tag. The address is the first of its two registers, 40013, and the data type is Float.",
    t6_bad: "Check the row again. Use the PV row, start at its first register, 40013, and choose Float.",
    t7: "Look at the fill temperature. The quality is Good. Now compare it with the panel before you believe it.",
    t7_bad: "Look at the two numbers side by side. The panel shows a temperature in the eighties, and the tag doesn't.",
    q3_ok: "Right. The read is working, so the network is fine. The server is joining the two halves in the wrong order. The map says low word first.",
    q3_no_net: "If the IP address or the [[unitId]] were wrong, the read would fail and the quality would be Bad. It's Good, so the server is reaching the filler. Look at how it's building the number.",
    q3_no_scan: "A slow scan gives you an old number. It doesn't give you an impossible one. The server is reading fine, so look at how it's joining the two registers.",
    t8: "Open the device's properties and set the word order to low word first, the way the map says.",
    t9: "Compare again. When the tag matches the panel and moves with it, mark it verified.",
    t10: "One more, and this one is meant to fail. Hana says an older map listed a valve at register 40090, and this controller doesn't have it. Add a Word tag there, so you know what a failed read looks like.",
    t11: "It's Bad, and it's only that tag. Open the [[eventLog]] and read the newest line.",
    t11_read: "Illegal data address. The controller answered, and it's telling you it has no such register. One Bad tag usually means an address problem. If every tag on a device goes Bad together, look at the connection: the IP address, the port or the [[unitId]].",
    t12: "Now delete that tag. Nothing unverified goes to Owen.",
    t13: "You have two verified tags. Add the bottle count on your own. It's on the map, it's thirty-two bits, and it's a whole number. Then verify it.",
    t13_bad: "A thirty-two-bit whole number is a DWord in this server, and the address is the first of its two registers.",
    t14: "Now hand over. The note to Owen lists each tag and the time you checked it against the panel.",
    t_done: "That's the whole habit. Set each tag up from the map, then prove the number against the machine before anyone relies on it. Capper 3 is next, and that one's yours.",
    s_generic: "Take your time. If you're not sure where to go next, select Show me where.",
    d_intro: "Capper 3 is yours. It's from a different maker, so read its map before you type anything. I won't prompt you this time. If you get stuck, the hint button is there, and each hint costs a few points. Owen needs it on the board for six.",
    d_done_good: "That's a clean hand-over. Every number on Owen's board is one you checked against the machine.",
    d_done_poor: "Have a look at what went on the board. Then run it again, and this time compare every tag with the capper's panel before you mark it.",
    d_done_short: "Nothing wrong went on the board, and that matters most. It isn't the whole job yet, though. Run it again and get all four verified before six."
  },

  TRY: {
    title: 'Try it: connect Filler 3 with Marisol',
    time: '5:12 AM · Marlow Creek Beverages · Line 3',
    parts: ['Connect to the filler', 'Your first tag', 'A number with decimals', 'When a read fails', 'Hand over'],
    steps: [
      { id: 't1',  part: 0, say: 't1',  do: 'In the server, select Add channel and choose the Modbus TCP driver.', where: 'addChannel', done: 'channelModbus' },
      { id: 't2',  part: 0, say: 't2',  do: 'Add a device. Copy Filler 3\'s IP address, port and [[unitId]] from the site sheet in Your references.', where: 'addDevice', done: 'deviceFiller3', bad: 't2_bad' },
      { id: 't3',  part: 1, say: 't3',  do: 'Add a tag for line speed: address 40001, data type Word.', where: 'addTag', done: 'tagLineSpeed', bad: 't3_bad' },
      { id: 't4',  part: 1, say: 't4',  do: 'Open the [[testClient]] tab in the server.', where: 'tabTestClient', done: 'viewTestClient' },
      { id: 'q1',  part: 1, ask: 'q1' },
      { id: 't5',  part: 1, say: 't5',  do: 'On the line speed row, select [[compare]]. If the two match, mark the tag verified.', where: 'compareLineSpeed', done: 'verifiedLineSpeed' },
      { id: 'q2',  part: 2, ask: 'q2' },
      { id: 't6',  part: 2, say: 't6',  do: 'Add a tag for fill temperature: address 40013, data type Float.', where: 'addTag', done: 'tagFillTemp', bad: 't6_bad' },
      { id: 't7',  part: 2, say: 't7',  do: 'On the fill temperature row, select [[compare]] and decide whether the two match.', where: 'compareFillTemp', done: 'mismatchFillTemp', bad: 't7_bad' },
      { id: 'q3',  part: 2, ask: 'q3' },
      { id: 't8',  part: 2, say: 't8',  do: 'Open Filler 3\'s device properties and set [[wordOrder]] to Low word first.', where: 'deviceProps', done: 'wordOrderLow' },
      { id: 't9',  part: 2, say: 't9',  do: 'Compare the fill temperature with the panel again, then mark it verified.', where: 'compareFillTemp', done: 'verifiedFillTemp' },
      { id: 't10', part: 3, say: 't10', do: 'Add a Word tag at address 40090. Expect it to fail.', where: 'addTag', done: 'tagBadAddress' },
      { id: 't11', part: 3, say: 't11', do: 'Open the [[eventLog]] tab and read the newest line.', where: 'tabEventLog', done: 'viewEventLog', then: 't11_read' },
      { id: 't12', part: 3, say: 't12', do: 'Delete the tag at 40090.', where: 'deleteBadTag', done: 'badTagGone' },
      { id: 't13', part: 4, say: 't13', do: 'Add the bottle count from the register map, then compare it with the panel and mark it verified.', where: 'addTag', done: 'verifiedBottleCount', bad: 't13_bad' },
      { id: 't14', part: 4, say: 't14', do: 'Select Hand over to Owen.', where: 'handOver', done: 'handedOver' }
    ],
    questions: {
      q1: { stem: 'Line speed shows a value, and its quality says Good. What has Good told you?',
            options: [
              { id: 'A', text: 'The server reached the filler\'s controller and read that register.', ok: true, say: 'q1_ok' },
              { id: 'B', text: 'The value on the screen is the filler\'s true line speed right now.', say: 'q1_no' },
              { id: 'C', text: 'The tag has been set up with the right address and data type.', say: 'q1_no' } ] },
      q2: { stem: 'Next is the fill temperature. The map has two rows for it. SP is the setpoint, the temperature the filler is told to hold. PV is the process value, what the sensor measures. Owen\'s board has to show how hot the juice is. Which row do you use?',
            options: [
              { id: 'A', text: 'SP, registers 40011 and 40012, because it is listed first on the map.', say: 'q2_no' },
              { id: 'B', text: 'Either row, because both of them are fill temperature in degrees.', say: 'q2_no' },
              { id: 'C', text: 'PV, registers 40013 and 40014, because it is the measured value.', ok: true, say: 'q2_ok' } ] },
      q3: { stem: 'The quality is Good, and the number can\'t be a temperature. What do you check first?',
            options: [
              { id: 'A', text: 'The IP address and [[unitId]], against Filler 3\'s row on the site sheet.', say: 'q3_no_net' },
              { id: 'B', text: 'The data type and [[wordOrder]], against the notes on the register map.', ok: true, say: 'q3_ok' },
              { id: 'C', text: 'The scan rate, in case the server is reading the filler too slowly.', say: 'q3_no_scan' } ] }
    },
    handover: { title: 'Hand-over note to Owen', lead: 'Filler 3, checked against the machine\'s panel this morning:', sent: 'Sent to Owen at 5:27 AM.' },
    done: { title: 'Filler 3 is on the board', text: 'Three tags, each one compared with the filler\'s panel before it went to Owen.', next: 'On your own: Capper 3' }
  },

  /* ------------------------------------------------ DO ------------------------------------------------ */
  OWEN: {
    o_ask: "Morning, it's Owen. Shift starts at six. Can I put Capper 3 on the board now?",
    o_A: "Great. It's going up now.",
    o_B: "That works. Send me the list, and I'll add the rest when you say so.",
    o_C: "Okay. I'll keep the whole tile dark until I hear from you."
  },

  OUTCOME: {
    e_good: "At six, Capper 3 went on the board with four numbers you had checked against the machine. At twenty to eight the reject count started to climb. Owen saw it, and the crew changed a worn chuck before the line fell behind.",
    e_poor: "At six, Capper 3 went on the board, and at least one number on it wasn't what it said it was. Nobody could tell from the board, because every tag said Good. The crew found out when someone walked past the capper's own panel.",
    e_short: "At six, Capper 3 went on the board with the numbers you had checked, and every one of them was right. The rest of the tile stayed dark, so the crew walked to the capper's panel for what was missing."
  },

  DO: {
    title: 'On your own: Capper 3',
    time: '5:31 AM · Marlow Creek Beverages · Line 3',
    brief: 'Owen needs four numbers from Capper 3 on the morning board: caps applied, reject count, cap torque and whether the capper is running. Capper 3\'s map and the site sheet are under Your references.',
    rule: 'To pass you need 80 points or more, with all four tags handed over and every one matching the machine.',
    list: [
      { key: 'caps',    name: 'Caps applied' },
      { key: 'rejects', name: 'Reject count' },
      { key: 'torque',  name: 'Cap torque' },
      { key: 'running', name: 'Capper running' }
    ],
    tracker: { title: 'Your hand-over', states: ['Not added', 'Reading', 'Bad', 'Verified by you'], hints: 'Hints used', board: 'Owen\'s board, as it would look now' },
    hintBtn: 'Give me a hint (costs 5 points)',
    hints: {
      none:    'Start the way you did on Filler 3: a channel, then the device, then one tag at a time.',
      link:    'When every tag on a device is Bad together, look at the connection. Check all three values in Capper 3\'s row on the site sheet.',
      address: 'Capper 3\'s map lists offsets that start at 0. This server counts holding registers from 40001, so offset 2 would be register 40003.',
      type:    'Read the map\'s note on 32-bit values, then check the data type and the device\'s [[wordOrder]]. Capper 3 isn\'t built like Filler 3.',
      verify:  'A tag isn\'t finished until you\'ve compared it with the capper\'s panel and marked it verified.',
      ready:   'All four tags are verified. Select Hand over to Owen.'
    },
    decision: {
      who: 'owen', say: 'o_ask',
      stem: 'Owen is asking before you\'ve finished. What do you tell him?',
      options: [
        { id: 'A', text: 'Yes, go ahead. All of the tags are reading Good in the [[testClient]].', points: 0, reply: 'o_A',
          note: 'Good only says the reads are working. You\'ve just told Owen to trust numbers that nobody has compared with the capper.' },
        { id: 'B', text: 'The ones I\'ve checked against the capper\'s panel, yes. I\'ll send the rest once I\'ve checked them.', points: 10, reply: 'o_B',
          note: 'Owen gets what\'s proven now, and he knows exactly what\'s still to come.' },
        { id: 'C', text: 'Not yet. I\'ll message you once all four of them are completely finished.', points: 5, reply: 'o_C',
          note: 'That\'s safe, but Owen starts the shift with nothing from Capper 3 when some of it was ready.' } ]
    },
    end: {
      title: 'Six o\'clock: the morning board',
      good: 'Every number on the board matches the machine.',
      poor: 'One or more numbers on the board don\'t match the machine.',
      short: 'Every number on the board matches the machine. One or more are still missing.',
      table: ['Tag', 'The board shows', 'The capper shows', 'Result'],
      results: { ok: 'Matches', wrong: 'Doesn\'t match', missing: 'Not handed over' },
      score: ['Tags right when you first marked them verified', 'Your answer to Owen', 'Nothing wrong handed over', 'Hints'],
      pass: 'Passed', fail: 'Not yet',
      again: 'Run Capper 3 again', review: 'Look at my project again', next: 'Go to the module check'
    }
  },

  /* ------------------------------------------------ CHECK ------------------------------------------------ */
  CHECK: {
    title: 'Module check, in certification style',
    intro: 'Six questions and one hands-on task, worth ten points. You need eight to pass. As in a certification exam, you won\'t see which answers were right until you submit. You can flag a question and come back to it, and there is no time limit.',
    domains: { concepts: 'How a value travels', configure: 'From a register map to a tag', diagnose: 'Verify and diagnose' },
    items: [
      { id: 'c1', domain: 'concepts', objective: 'EO1',
        stem: 'A historian has stopped receiving one value from a packaging line, and every other value from that machine is arriving. In the connectivity server, which part of the project holds the address and data type for that single value?',
        options: [
          { id: 'A', text: 'The channel, because it carries the protocol for the whole line.' },
          { id: 'B', text: 'The device, because it stands for the machine\'s controller.' },
          { id: 'C', text: 'The tag, because it describes one value on that controller.', ok: true },
          { id: 'D', text: 'The client, because it decides which values are requested.' } ],
        why: 'A tag is one value: its address, its data type and how often it is read. The channel and device are shared by every tag on the machine, and the others are still arriving.' },
      { id: 'c2', domain: 'concepts', objective: 'EO5',
        exhibit: { kind: 'client', rows: [ { tag: 'Oven2.ZoneTemp', value: '-2.42e-41', quality: 'Good', time: '05:12:07' } ] },
        stem: 'This row is from the [[testClient]]. The oven\'s panel shows a zone temperature of 212.5 °C. What does the row tell you?',
        options: [
          { id: 'A', text: 'The server is reading the register, and the tag\'s data type or word order needs checking.', ok: true },
          { id: 'B', text: 'The oven\'s controller has gone offline, and the server is holding the last value it read.' },
          { id: 'C', text: 'The scan rate is too slow for a temperature, so the value has drifted from the panel.' },
          { id: 'D', text: 'The value is right, because the server only reports Good once a value has been verified.' } ],
        why: 'Good means the read worked. A value that can\'t be a temperature, read successfully, points at how the number is being built: the data type or the word order.' },
      { id: 'c3', domain: 'configure', objective: 'EO2',
        exhibit: { kind: 'sheet', note: 'Holding registers are listed by offset. Offset 0 is the first holding register. 32-bit values: high word first.', rows: [ ['16 to 17', 'Motor current', 'FLOAT32', 'A'], ['18', 'Fault code', 'UINT16', ''] ] },
        stem: 'This is part of a mixer\'s register map. The server counts holding registers from 40001. Which address and data type do you enter for motor current?',
        options: [
          { id: 'A', text: 'Address 40016, with the data type set to Float.' },
          { id: 'B', text: 'Address 40017, with the data type set to Float.', ok: true },
          { id: 'C', text: 'Address 40017, with the data type set to DWord.' },
          { id: 'D', text: 'Address 40018, with the data type set to Float.' } ],
        why: 'Offset 0 is register 40001, so offset 16 is register 40017. The map says FLOAT32, and in this server that is a Float.' },
      { id: 'c4', domain: 'diagnose', objective: 'EO6',
        exhibit: { kind: 'log', rows: [ ['05:40:14', 'Error', 'Mixer2 is not responding.'] ], note: 'All five tags on Mixer2 show Bad. This line has repeated four times.' },
        stem: 'Every tag on Mixer2 went Bad at the same moment, and this is the [[eventLog]]. Where do you look first?',
        options: [
          { id: 'A', text: 'Each tag\'s address, compared with the mixer\'s register map.' },
          { id: 'B', text: 'The device\'s [[wordOrder]], compared with the note on its map.' },
          { id: 'C', text: 'Each tag\'s scan rate, in case the mixer is being asked too often.' },
          { id: 'D', text: 'The device\'s IP address, port and [[unitId]], and the network path.', ok: true } ],
        why: 'When every tag on a device fails together, the fault is in what they share: the connection to the controller.' },
      { id: 'c5', domain: 'diagnose', objective: 'EO6',
        exhibit: { kind: 'log', rows: [ ['05:44:02', 'Warning', 'Wrapper1.FilmLength: the device rejected address 40120 (illegal data address).'] ], note: 'FilmLength shows Bad. The other three tags on Wrapper1 show Good.' },
        stem: 'One tag on Wrapper1 is Bad and the others are Good. This is its line in the [[eventLog]]. What is the most likely cause?',
        options: [
          { id: 'A', text: 'The wrapper\'s controller is switched off or unplugged from the network.' },
          { id: 'B', text: 'The tag points at a register that this controller doesn\'t have.', ok: true },
          { id: 'C', text: 'The device\'s word order is the opposite of what the map says.' },
          { id: 'D', text: 'The tag reads the setpoint row where it needs the measured row.' } ],
        why: 'The controller answered, and it rejected that one address. The other tags prove the connection is fine. A wrong word order or the wrong row would still read Good.' },
      { id: 'c6', domain: 'diagnose', objective: 'EO8',
        stem: 'You have compared three of a machine\'s five tags with its panel, and all three match. The other two read Good, and you haven\'t compared them yet. The supervisor asks whether the machine can go on the board now. What do you hand over?',
        options: [
          { id: 'A', text: 'All five tags, because every one of them is reading Good right now.' },
          { id: 'B', text: 'All five tags, with a note that two of them are still unverified.' },
          { id: 'C', text: 'The three verified tags now, and the other two once they\'re checked.', ok: true },
          { id: 'D', text: 'Nothing at all, until every one of the five tags has been verified.' } ],
        why: 'A number on the board gets trusted, with or without a note. Hand over what is proven, and say when the rest will follow.' }
    ],
    task: {
      id: 'p1', domain: 'diagnose', objective: 'EO7', points: 4,
      title: 'Hands-on task: Labeller 3',
      brief: 'Labeller 3 was set up yesterday with three tags. Owen says two of the numbers on the board look wrong. Every tag reads Good. Find the two that are wrong, fix them, and verify all three against the labeller\'s panel. Select Submit task when you\'re done.',
      submit: 'Submit task'
    },
    report: {
      title: 'Your result', pass: 'Passed', fail: 'Not yet',
      byDomain: 'By topic', review: 'Review each question',
      yours: 'Your answer', right: 'Correct answer', notAnswered: 'Not answered',
      taskRows: { ok: 'Fixed and verified', kept: 'Already right, and verified', wrong: 'Still doesn\'t match the machine', unverified: 'Right, but not marked verified' },
      again: 'Take the check again', back: 'Back to the lesson'
    }
  },

  /* ------------------------------------------------ BEFORE YOU START ------------------------------------------------ */
  PREDICT: {
    title: 'Before you start',
    lead: 'Three statements about data from a machine. Say whether you agree. Nothing here is scored, and you\'ll see them again at the end.',
    items: [
      { id: 'p1', text: 'If a tag\'s quality says Good, the value is the right number.', truth: false,
        after: 'Good means the read worked. The tag can still point at the wrong register, or join two registers in the wrong order.' },
      { id: 'p2', text: 'If one tag on a machine reads Bad, the network to that machine is probably down.', truth: false,
        after: 'One Bad tag usually means that tag\'s address is wrong. When the connection is down, every tag on the device goes Bad together.' },
      { id: 'p3', text: 'Two makers can list the same register in different ways on their register maps.', truth: true,
        after: 'Some maps number registers from 40001 and some list offsets from 0. Makers also differ on which half of a 32-bit value comes first.' }
    ],
    agree: 'I agree', disagree: 'I disagree', youSaid: 'You said', lessonShowed: 'What the lesson showed'
  },

  /* ------------------------------------------------ REFERENCES (the documents on your desk) ------------------------------------------------ */
  REFS: {
    title: 'Your references',
    tabs: { panel: 'Machine panel', map: 'Register map', site: 'Site sheet' },
    panelNote: 'A live view of the machine\'s own operator panel. For this exercise, treat it as the truth.',
    site: { title: 'Marlow Creek Beverages · Line 3 network (from Hana Sato)', cols: ['Machine', 'IP address', 'Port', 'Unit ID'],
            rows: [ ['Filler 3', '10.20.3.15', '502', '1'], ['Capper 3', '10.20.3.22', '502', '3'], ['Labeller 3', '10.20.3.31', '502', '1'] ] },
    filler: { title: 'Filler 3 register map', maker: 'Brandt HF-12 hot filler',
              note: 'Register numbers start at 40001. 32-bit values: low word first.',
              cols: ['Register', 'Name', 'Type', 'Units'],
              rows: [ ['40001', 'Line speed', 'UINT16', 'bottles/min'], ['40003 to 40004', 'Bottle count, this shift', 'UINT32', 'bottles'],
                      ['40011 to 40012', 'Fill temperature SP (setpoint)', 'FLOAT32', '°C'], ['40013 to 40014', 'Fill temperature PV (measured)', 'FLOAT32', '°C'] ] },
    capper: { title: 'Capper 3 register map', maker: 'Halvern CT-200 capper',
              note: 'Holding registers are listed by offset. Offset 0 is the first holding register. 32-bit values: high word first. Coils are a separate table, also counted from 0.',
              cols: ['Offset', 'Name', 'Type', 'Units'],
              rows: [ ['4 to 5', 'Caps applied, this shift', 'UINT32', 'caps'], ['7', 'Recipe number', 'UINT16', ''], ['8', 'Reject count, this shift', 'UINT16', 'bottles'],
                      ['9', 'Reject limit', 'UINT16', 'bottles'], ['20 to 21', 'Cap torque, measured', 'FLOAT32', 'N·m'], ['22 to 23', 'Cap torque, target', 'FLOAT32', 'N·m'],
                      ['Coil 0', 'Capper running', 'BOOL', ''] ] },
    labeller: { title: 'Labeller 3 register map', maker: 'Orrin L-40 labeller',
                note: 'Register numbers start at 40001. 32-bit values: high word first.',
                cols: ['Register', 'Name', 'Type', 'Units'],
                rows: [ ['40001', 'Labels per minute', 'UINT16', 'labels/min'], ['40005 to 40006', 'Labels applied, this shift', 'UINT32', 'labels'],
                        ['40011 to 40012', 'Glue temperature SP (setpoint)', 'FLOAT32', '°C'], ['40013 to 40014', 'Glue temperature PV (measured)', 'FLOAT32', '°C'] ] },
    typeHelp: 'In this server: UINT16 is Word, UINT32 is DWord, FLOAT32 is Float, and a coil is Boolean. Holding registers start at 40001 and coils start at 00001.'
  }
};
