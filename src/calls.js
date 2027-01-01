// Offsets and durations in seconds for the mono recordings in assets/dot.mp3.
export const calls = {
  test: [0.0000, 5.3740],  // Unit three, Dot here. Give me a lamp test. Red means running, green means stopped.
  tested: [5.4690, 3.4440],  // Good. Lamps check out. I'll talk you through the night.
  handover: [9.0080, 4.6740],  // Unit three, Dot here. She's yours. Three hundred megawatts, everything steady.
  ack: [13.7770, 2.3840],  // Hit acknowledge. Quiet that horn.
  cwAStop: [16.2560, 2.9740],  // Strainer A's clogged. Stop circulation pump A.
  flushA: [19.3250, 2.8740],  // Hold flush A for about four seconds.
  cwA: [22.2940, 2.0940],  // Start circulation pump A.
  clear: [24.4830, 2.4740],  // That's it. Keep an eye on the board.
  cwBStop: [27.0520, 2.8840],  // Strainer B's clogged. Stop circulation pump B.
  flushB: [30.0310, 2.7940],  // Hold flush B for about four seconds.
  cwB: [32.9200, 2.1440],  // Start circulation pump B.
  lvlSel: [35.1590, 3.0540],  // Level gauge froze up. Switch to channel two.
  feedAuto: [38.3080, 2.1940],  // Put feed control on auto.
  fpC: [40.5970, 3.0940],  // Lost a feed pump. Start the spare, pump C.
  fpCStop: [43.7860, 1.8240],  // Stop spare pump C.
  fpA: [45.7050, 1.7540],  // Start feed pump A.
  fpB: [47.5540, 1.7940],  // Start feed pump B.
  tie: [49.4430, 2.3540],  // Close the bus tie. Share the load.
  tieOff: [51.8920, 2.4040],  // Load's balanced. Open the bus tie.
  lubeX: [54.3910, 2.9240],  // Oil pressure's falling. Start the battery pump, now.
  lubeM: [57.4100, 1.9540],  // Start the main oil pump.
  lubeXOff: [59.4590, 2.7540],  // Main oil's back. Stop the battery pump.
  cooler91: [62.3080, 2.4340],  // Oil cooler to ninety-one.
  cooler50: [64.8370, 2.0240],  // Oil cooler to fifty.
  eject: [66.9560, 2.8940],  // Losing vacuum. Start the air ejector.
  block: [69.9450, 2.7640],  // Valve's stuck open. Shut the relief block.
  blockOpen: [72.8040, 2.1340],  // Open the relief block again.
  relief: [75.0330, 2.2340],  // Put the relief switch on auto.
  brkA: [77.3620, 2.0140],  // Close the bus A feed.
  brkB: [79.4710, 1.8740],  // Close the bus B feed.
  lockA: [81.4400, 2.3440],  // Bus A tripped. Wait for the breaker.
  lockB: [83.8790, 2.3240],  // Bus B tripped. Wait for the breaker.
  dg: [86.2980, 2.8040],  // Transformer A's gone. Start the diesel.
  spin: [89.1970, 2.1540],  // Let the diesel spin up.
  dgBrk: [91.4460, 2.5540],  // She's ready. Close diesel to bus A.
  dgOff: [94.0950, 2.6840],  // Normal power's back. Stop the diesel.
  fanA: [96.8740, 2.3740],  // Switch fan A to run.
  fanB: [99.3430, 2.2840],  // Switch fan B to run.
  fuel0: [101.7220, 1.9740],  // Cut the fuel to zero.
  fuel50: [103.7910, 2.2840],  // Bring the fuel down to fifty.
  air100: [106.1700, 2.2240],  // Air damper, wide open.
  purge: [108.4890, 3.2840],  // Let the fuel clear. Don't touch that igniter.
  air50: [111.8680, 1.8840],  // Air to fifty.
  fuel15: [113.8470, 2.1740],  // Fuel to fifteen.
  ign: [116.1160, 2.5840],  // Furnace clear. Hit the igniter.
  air25: [118.7950, 1.7540],  // Air to twenty-five.
  recover: [120.6440, 3.0140],  // Wait for vacuum and oil pressure to recover.
  latch: [123.7530, 2.0440],  // Press the turbine latch.
  rpm: [125.8920, 2.9040],  // Let her settle at thirty-six hundred.
  excite: [128.8910, 3.3940],  // Trim the excitation. Get the voltage back to twenty-two.
  sync: [132.3800, 2.7640],  // Watch the needle. Wait till it hits twelve.
  genBk: [135.2390, 2.0140],  // Close the generator breaker, now.
  throttle0: [137.3480, 1.7540],  // Shut the throttle.
  throttle15: [139.1970, 1.7940],  // Throttle to fifteen.
  throttle50: [141.0860, 1.8840],  // Throttle to fifty.
  reduced: [143.0650, 2.8840],  // Keep the load low till the fan's back.
  air65: [146.0440, 1.8940],  // Air to sixty-five.
  fuel65: [148.0330, 1.8440],  // Fuel to sixty-five.
  throttle65: [149.9720, 2.0740],  // Throttle to sixty-five.
  air70: [152.1410, 1.8640],  // Air to seventy.
  fuel70: [154.1000, 1.9340],  // Fuel to seventy.
  throttle70: [156.1290, 2.0540],  // Throttle to seventy.
  air75: [158.2780, 2.0540],  // Air to seventy-five.
  fuel75: [160.4270, 2.1040],  // Fuel to seventy-five.
  throttle75: [162.6260, 2.1940],  // Throttle to seventy-five.
  air80: [164.9150, 2.1940],  // Air to eighty.
  fuel80: [167.2040, 1.9640],  // Fuel to eighty.
  throttle80: [169.2630, 2.0140],  // Throttle to eighty.
  air85: [171.3720, 1.9640],  // Air to eighty-five.
  fuel85: [173.4310, 2.1740],  // Fuel to eighty-five.
  throttle85: [175.7000, 2.0740],  // Throttle to eighty-five.
  ep7: [177.8690, 3.9140],  // Clogged strainer. Check the vacuum tab, E P seven.
  ep6: [181.8780, 4.2240],  // Oil cooler trouble. Turbine tab, E P six.
  ep3: [186.1970, 3.7440],  // Lost a fan. Fire tab, E P three.
  ep2: [190.0360, 3.8240],  // Feed pump's down. Feed tab, E P two.
  ep10: [193.9550, 3.7640],  // Check that level gauge. Feed tab, E P ten.
  ep1: [197.8140, 4.0340],  // Transformer trouble. Power tab, E P one.
};
