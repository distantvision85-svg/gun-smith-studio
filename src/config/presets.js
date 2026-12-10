// Gun-Smith Studio v5.2 — Rifle Profiles, Stock Presets, Skins & Slider Definitions
    const RIFLE_PROFILES = {
      m95m: {
        id: 'm95m',
        name: 'Steyr-Mannlicher M95M',
        subtitle: 'Yugoslav Kragujevac 7.92x57mm Mauser Conversion',
        caliber: '7.92x57mm',
        actionType: 'Straight-Pull Bolt Action',
        barrelLength: 22.8,
        overallLength: 43.1,
        bareWeight: '8.5 lb (3.86 kg)',
        breechOD: 1.262,
        midBarrelOD: 0.850,
        muzzleOD: 0.615,
        receiverWidth: 1.060,
        receiverLength: 6.85,
        frontScrewX: -0.65,
        rearScrewX: -7.35,
        recoilLugX: -0.65,
        recoilLugDepth: 1.05,
        recoilLugWidth: 0.85,
        magBoxLength: 3.30,
        magBoxWidth: 0.88,
        magBoxDepth: 2.05,
        cadDbUrl: 'https://docs.google.com/spreadsheets/d/1kvK_cdz-6MbDLQhnLTs5iZmUngdg8HyI69EhT8mWlVw/edit',
        epistemicSummary: { total: 28, verified: 3, extrapolated: 6, unverified: 19 },
        recommendedBlank: '34.5" L × 7.25" H × 2.375" T (10/4 Rough Stock)',
        defaultPreset: 'classic_sporter',
        defaults: {
          lop: 13.75, dropComb: 0.45, dropHeel: 0.95, castOff: 0.0,
          forendLength: 11.50, forendWidth: 1.48, gripDepth: 1.25, gripAngle: 52,
          pitch: 3.5, cheekRelief: 0.20, padThick: 0.75,
          cheekStyle: 'shadowline', forendTip: 'ebony'
        },
        xrayFlagLabel: 'M95M 32mm Breech Flange & Closed Mag Box Wall (>=0.350")',
        flags: [
          {
            id: 'FLAG 1', title: 'Heavy 32.0 mm (1.262") Barrel Breech Flange',
            detail: 'Yugoslav M95M conversion uses a 1.262" breech flange (vs. 1.140" on standard 8x56R M95). Exterior sidewalls are widened to 1.960" at X=0.000" with a 1.342" barrel channel (+0.040" radial float) to prevent sidewall blow-out.'
          },
          {
            id: 'FLAG 2', title: 'Closed-Bottom Fixed Box Magazine (7.92mm Spacer)',
            detail: 'Unlike the open en-bloc drop-through chute on standard M95s, the M95M feeds from 5-round stripper clips in a closed-bottom fixed box. Maintain >= 0.350" wood wall thickness around the magazine well.'
          },
          {
            id: 'FLAG 3', title: 'Rear Action Screw & Tang Offset (-7.350")',
            detail: 'Rear pillar bore (0.375" OD) at X=-7.350" must terminate cleanly into the trigger guard tang strap ahead of the pistol grip cap sweep (X=-8.100") to avoid breakout.'
          }
        ],
        specsTable: [
          ['Barrel Tenon Thread', '1.0625" (26.99 mm)', 'Verified', 'Steyr M95M CAD DB (DoubleGun BBS)', '12 TPI, 0.708-0.710" stub', 1.0625],
          ['Barrel Breech Shoulder OD', '1.262" (32.05 mm)', 'Verified', 'Steyr M95M CAD DB (Yugo 32mm)', '+0.040" radial float (1.342" ch.)', 1.262],
          ['Barrel Mid-Body OD', '0.850" (21.59 mm)', 'Verified', 'Steyr M95M CAD DB', '+0.040" radial float', 0.850],
          ['Trigger Guard Assembly (M95 Ref)', '7.875" L × 0.75" W × 2.625" H', 'Verified', 'APEX Gun Parts (MNLR-0142)', '0.63 lb surplus housing ref.', 7.875],
          ['Receiver Ring OD', '1.262" (32.05 mm)', 'Extrapolated', 'Steyr M95M CAD DB v4', '+0.015" radial bedding', 1.262],
          ['Barrel Forend Tip OD', '0.760" (19.30 mm)', 'Extrapolated', 'Steyr M95M CAD DB v4', '+0.040" radial float', 0.760],
          ['Rear Action Screw Offset', '-7.350" (-186.69 mm)', 'Extrapolated', 'Steyr M95M CAD DB v4', '3/8" OD pillar, >=0.50" grip gap', -7.350],
          ['Receiver Main Body Width', '1.060" (26.92 mm)', 'Unverified', 'Bench Caliper Req. (CAD DB)', '±0.015" (1/8" R internal corners)', 1.060],
          ['Receiver Main Body Length', '6.850" (173.99 mm)', 'Unverified', 'Bench Caliper Req. (CAD DB)', '±0.015" from X=0', 6.850],
          ['Recoil Lug Face (X)', '-0.650" (0.32"T × 0.85"W × 1.05"D)', 'Unverified', 'Bench Caliper Req. (CAD DB)', '0.000" rear / +0.015" front', -0.650],
          ['Rear Tang Width / Depth', '0.620" W / 0.280" below bore', 'Unverified', 'Bench Caliper Req. (CAD DB)', '±0.010" flush fit', 0.620]
        ],
        sources: [
          { label: 'Steyr M95M CAD DB (Drive)', url: 'https://docs.google.com/spreadsheets/d/1kvK_cdz-6MbDLQhnLTs5iZmUngdg8HyI69EhT8mWlVw/edit' },
          { label: 'Gun & Gunstock Spec DB', url: 'https://docs.google.com/spreadsheets/d/1GYR0VWyxxDG9HqF-6_7sBu08ZPwZ8qAmXUzaC1Haef4/edit' },
          { label: 'APEX M95 Trigger Guard', url: 'https://www.apexgunparts.com/steyr-m95-trigger-guard-assembly-complete-good.html' },
          { label: 'Royal Tiger M95 Bolt', url: 'https://royaltigerimports.com/shop/steyr-m95-bolt-assembly/' },
          { label: 'Kromar M.95 Blueprint', url: 'https://commons.wikimedia.org/wiki/File:Mannlicher_M95_-_Kromar.jpg' },
          { label: 'EBAYONET Yugo M95M', url: 'https://ebayonet.com/articles/yugoslav-m95m/' },
          { label: 'Numrich M95/M95M Parts (#990030/#507410)', url: 'https://www.gunpartscorp.com/gun-manufacturer/steyr/rifles-steyr/1895-steyr' }
        ]
      },
      vl63: {
        id: 'vl63',
        name: 'Sako VL63 Finnwolf',
        subtitle: 'Finnish Short-Action Lever-Action (.243 Winchester)',
        caliber: '.243 Win',
        actionType: 'Dual-Gear Rack & Pinion Lever (60° Throw)',
        barrelLength: 22.875,
        overallLength: 42.875,
        bareWeight: '7 lb 3 oz (3.26 kg)',
        breechOD: 1.120,
        midBarrelOD: 0.780,
        muzzleOD: 0.580,
        receiverWidth: 1.100,
        receiverLength: 6.20,
        frontScrewX: -0.55,
        rearScrewX: -5.85,
        recoilLugX: -0.55,
        recoilLugDepth: 0.96,
        recoilLugWidth: 0.88,
        magBoxLength: 3.05,
        magBoxWidth: 0.84,
        magBoxDepth: 1.92,
        cadDbUrl: 'https://docs.google.com/spreadsheets/d/1CxEkLKCnTFBa2jlnU-LTJejKoaNdGMiVfJ9ALE9bGds/edit',
        epistemicSummary: { total: 11, verified: 7, extrapolated: 2, unverified: 2 },
        recommendedBlank: '34.0" L × 7.25" H × 2.375" T (Walnut / Laminate)',
        defaultPreset: 'monte_carlo',
        defaults: {
          lop: 13.75, dropComb: 0.48, dropHeel: 1.38, castOff: 0.0,
          forendLength: 11.25, forendWidth: 1.44, gripDepth: 1.25, gripAngle: 54,
          pitch: 3.5, cheekRelief: 0.22, padThick: 0.50,
          cheekStyle: 'shadowline', forendTip: 'ebony'
        },
        xrayFlagLabel: 'VL63 60° Rack-and-Pinion Lever Linkage Sweep Arc & 0.32" Sidewalls',
        flags: [
          {
            id: 'FLAG 1', title: 'Dynamic 60° Dual-Gear Rack & Pinion Linkage Sweep',
            detail: 'The Finnwolf internal dual-gear rack-and-pinion linkage sweeps downward dynamically during the 60° lever throw. The rear linkage pocket must clear this sweep arc completely or the action will jam out of battery.'
          },
          {
            id: 'FLAG 2', title: 'Slender Receiver Sidewalls (~0.32" Wood) & Mandatory Pillars',
            detail: 'The slender slab-sided receiver (~1.10" wide) leaves thin sidewalls (~0.32" wood) around the flush 3/4-round double-stack magazine well. 3/8" OD aluminum or steel pillar bedding is mandatory to prevent recoil splitting.'
          },
          {
            id: 'FLAG 3', title: 'Semi-Inlet Blank Variance & Tapered Dovetail',
            detail: 'Commercial aftermarket stockmakers only supply 80%-90% semi-inlet blanks. Bench caliper verification on bare steel is strictly required before final 3D finish carving on exhibition walnut.'
          }
        ],
        specsTable: [
          ['Overall Rifle Length (OAL)', '42.875" (1089.03 mm)', 'Verified', 'Sako VL63 CAD DB / Guns Int\'l', 'Factory spec (photo scaling)', 42.875],
          ['Factory Barrel Length', '22.875" (581.03 mm)', 'Verified', 'Sako VL63 CAD DB / The Field', '22-7/8" to 23.0"', 22.875],
          ['Factory Length of Pull (LOP)', '13.750" (349.25 mm)', 'Verified', 'Sako VL63 CAD DB', '0.000" pad allowance', 13.750],
          ['Bare Rifle Weight', '7 lb 3 oz (3.26 kg)', 'Verified', 'Sako VL63 CAD DB / Guns Int\'l', 'Factory bare rifle', null],
          ['Action Mechanism', '60° Lever, Dual-Gear Rack & Pinion', 'Verified', 'The Field (2024) / Cornell Pubs', 'Clear 60° linkage sweep arc', null],
          ['Magazine System', 'Flush 3/4-rd Double-Stack (2.83" OAL)', 'Verified', 'Waters Rifleman (72 mm max)', '±0.1 mm billet tolerance', 2.830],
          ['Optic Interface', 'Pre-installed Tapered Sako Dovetail', 'Verified', 'Hunting Trade / 24hourcampfire', '4 factory mount screws', null],
          ['Action Screw Spacing (C-to-C)', '6.500" (165.10 mm)', 'Extrapolated', 'Sako VL63 CAD DB V2', '3/8" OD pillars mandatory', 6.500],
          ['Barrel Breech OD (X=0)', '1.120" (28.45 mm)', 'Extrapolated', 'Sako VL63 CAD DB V2', '+0.040" radial float', 1.120],
          ['Slab-Sided Receiver Width (Z)', '1.100" (27.94 mm)', 'Unverified', 'Bench Caliper Req. (CAD DB V2)', '+0.012" per side (~0.32" wood wall)', 1.100],
          ['Front Receiver Ring OD', '1.220" (30.99 mm)', 'Unverified', 'Bench Caliper Req. (CAD DB V2)', '+0.015" radial bedding', 1.220]
        ],
        sources: [
          { label: 'Sako VL63 CAD DB (Drive)', url: 'https://docs.google.com/spreadsheets/d/1CxEkLKCnTFBa2jlnU-LTJejKoaNdGMiVfJ9ALE9bGds/edit' },
          { label: 'Gun & Gunstock Spec DB', url: 'https://docs.google.com/spreadsheets/d/1GYR0VWyxxDG9HqF-6_7sBu08ZPwZ8qAmXUzaC1Haef4/edit' },
          { label: 'Guns Int\'l VL63 Underside', url: 'https://www.gunsinternational.com/guns-for-sale-online/rifles/sako-rifles/sako-finnwolf-vl63-lever-action-243-win--dom-1962.cfm?gun_id=101095290' },
          { label: 'Cottage Craft Semi-Inlet', url: 'https://cottagecraftworks.com/sako-model-vl63-l63-replacement-stock' },
          { label: 'Macon Gunstocks VL63', url: 'https://macongunstocks.com/store-inventory/ols/products/sako-vl-63-finnwolf-replacement-lever-action-stock' },
          { label: 'Cornell VL63 Manual', url: 'https://cornellpubs.com/product/1870/' },
          { label: 'Waters Rifleman Mag', url: 'https://watersrifleman.com/sako-finnwolf-vl63/' }
        ]
      },
      k31: {
        id: 'k31', category: 'Straight-Pull', make: 'Swiss Waffenfabrik Bern', name: 'Swiss Schmidt-Rubin K31',
        subtitle: 'Swiss Straight-Pull Carbine (7.5x55mm Swiss)', caliber: '7.5x55mm', actionFamily: 'turn_bolt',
        actionType: 'Straight-Pull Bolt (Front-Locking)', barrelLength: 25.67, overallLength: 43.50, bareWeight: '8.82 lb (4.0 kg)',
        breechOD: 1.18, midBarrelOD: 0.78, muzzleOD: 0.63, receiverWidth: 1.22, receiverLength: 6.50,
        defaultPreset: 'bavarian_hogback',
        defaults: { lop: 13.50, dropComb: 0.48, dropHeel: 1.25, castOff: 0.0, forendLength: 12.0, forendWidth: 1.54, gripDepth: 1.20, gripAngle: 52, pitch: 3.5, cheekRelief: 0.20, padThick: 0.50, cheekStyle: 'bavarian', forendTip: 'schnabel' },
        xrayFlagLabel: 'K31 Compact Front-Locking Straight-Pull Receiver & Heavy Barrel Contour',
        flags: [{ id: 'FLAG 1', title: 'Heavy Barrel & 6-Rd Detachable Box Mag', detail: 'Swiss K31 features a 652 mm (25.67") heavy-contour barrel and compact straight-pull receiver with aluminum barrel-band/tang bedding.' }],
        specsTable: [
          ['Cartridge', '7.5x55mm Swiss (GP11)', 'Verified', 'Wikipedia K31'],
          ['Barrel Length', '25.67" (652 mm)', 'Verified', 'Wikipedia K31'],
          ['Overall Length', '43.50" (1105 mm)', 'Verified', 'Wikipedia K31'],
          ['Bare Weight', '8.82 lb (4.0 kg)', 'Verified', 'Wikipedia K31']
        ],
        sources: [{ label: 'K31 Specifications', url: 'https://en.wikipedia.org/wiki/K31' }]
      },
      blr81: {
        id: 'blr81', category: 'Lever-Action', make: 'Browning', name: 'Browning BLR Lightweight \'81',
        subtitle: 'Rack-and-Pinion Rotating-Bolt Lever (.243 Win)', caliber: '.243 Win', actionFamily: 'lever',
        actionType: 'Rack & Pinion Lever-Action', barrelLength: 20.0, overallLength: 40.0, bareWeight: '6 lb 8 oz',
        breechOD: 1.08, midBarrelOD: 0.74, muzzleOD: 0.57, receiverWidth: 1.08, receiverLength: 6.00,
        defaultPreset: 'classic_sporter',
        defaults: { lop: 13.75, dropComb: 0.75, dropHeel: 1.31, castOff: 0.0, forendLength: 10.5, forendWidth: 1.40, gripDepth: 1.15, gripAngle: 50, pitch: 3.5, cheekRelief: 0.0, padThick: 0.50, cheekStyle: 'none', forendTip: 'rounded' },
        xrayFlagLabel: 'BLR Rack-and-Pinion Lever & Two-Piece Through-Bolt Stock',
        flags: [{ id: 'FLAG 1', title: 'Closest Modern Sibling to Sako VL63', detail: 'Uses a rack-and-pinion gear train driving a multi-lug rotating bolt with a 4-round detachable box magazine; factory stock uses 13-3/4" LOP, 3/4" drop at comb, 1-5/16" drop at heel.' }],
        specsTable: [
          ['Barrel Length', '20.0" Lightweight Sporter', 'Verified', 'Browning Official'],
          ['Overall Length', '40.0"', 'Verified', 'Browning Official'],
          ['Length of Pull (LOP)', '13.75" (13 3/4")', 'Verified', 'Browning Official'],
          ['Drop at Comb / Heel', '0.75" (3/4") / 1.31" (1 5/16")', 'Verified', 'Browning Official'],
          ['Bare Weight', '6 lb 8 oz', 'Verified', 'Browning Official']
        ],
        sources: [{ label: 'Browning BLR Official', url: 'https://www.browning.com/products/firearms/rifles/blr/blr-lightweight-81.html' }]
      },
      savage99: {
        id: 'savage99', category: 'Lever-Action', make: 'Savage Arms', name: 'Savage Model 99',
        subtitle: 'Hammerless Internal-Magazine Lever (.243 / .300 Savage)', caliber: '.243 Win', actionFamily: 'lever',
        actionType: 'Hammerless Lever-Action', barrelLength: 22.0, overallLength: 41.75, bareWeight: '7.25 lb',
        breechOD: 1.12, midBarrelOD: 0.76, muzzleOD: 0.59, receiverWidth: 1.12, receiverLength: 6.10,
        defaultPreset: 'classic_sporter',
        defaults: { lop: 13.50, dropComb: 0.55, dropHeel: 1.25, castOff: 0.0, forendLength: 10.75, forendWidth: 1.44, gripDepth: 1.10, gripAngle: 48, pitch: 3.5, cheekRelief: 0.0, padThick: 0.45, cheekStyle: 'none', forendTip: 'schnabel' },
        xrayFlagLabel: 'Savage 99 Hammerless Receiver & Tang Through-Bolt Interface',
        flags: [{ id: 'FLAG 1', title: 'Two-Piece Tang Through-Bolt Stock', detail: 'Classic hammerless lever action using a rear through-bolt stock attachment and slim schnabel or sporter forend.' }],
        specsTable: [
          ['Action', 'Hammerless Lever (Rotary or Detachable Mag)', 'Verified', 'Wikipedia Savage 99'],
          ['Barrel / OAL', '22.0" / 41.75"', 'Extrapolated', 'Standard 99F/99C Sporter']
        ],
        sources: [{ label: 'Savage Model 99', url: 'https://en.wikipedia.org/wiki/Savage_Model_99' }]
      },
      rem700sa: {
        id: 'rem700sa', category: 'Modern Centerfire Bolt', make: 'Remington', name: 'Remington 700 Short Action',
        subtitle: 'Industry-Standard Short-Action Bolt (.308 / .243 / 6.5 CM)', caliber: '.308 Win', actionFamily: 'turn_bolt',
        actionType: '2-Lug Push-Feed Turn-Bolt', barrelLength: 22.0, overallLength: 42.5, bareWeight: '7.25 lb',
        breechOD: 1.20, midBarrelOD: 0.82, muzzleOD: 0.65, receiverWidth: 1.35, receiverLength: 7.90,
        defaultPreset: 'benchrest',
        defaults: { lop: 13.50, dropComb: 0.35, dropHeel: 0.55, castOff: 0.0, forendLength: 12.0, forendWidth: 1.85, gripDepth: 1.45, gripAngle: 64, pitch: 2.0, cheekRelief: 0.16, padThick: 0.75, cheekStyle: 'rollover', forendTip: 'rounded' },
        xrayFlagLabel: 'R700 SA 6.500" Screw Spacing (1/4"-28) & 1.350" Cylindrical Receiver',
        flags: [{ id: 'FLAG 1', title: '6.500" Action Screw Spacing & BDL/DBM Inlet', detail: 'Standard Remington 700 SA uses 6.500" center-to-center 1/4"-28 SHCS (65 in-lb front, 45-55 in-lb rear). Extensive 3D-printable PETG-CF chassis files exist on Thingiverse and GrabCAD.' }],
        specsTable: [
          ['Action Screw Spacing', '6.500" C-to-C (1/4"-28 SHCS)', 'Verified', 'WOOX / MDT'],
          ['Action Screw Torque', 'Front 65 in-lb / Rear 45-55 in-lb', 'Verified', 'WOOX Torque Guide'],
          ['Receiver Outer Diameter', '1.350" Cylindrical', 'Verified', 'AccurateShooter / WOOX']
        ],
        sources: [
          { label: 'WOOX R700 Fit Guide', url: 'https://wooxstore.com/blogs/woox-journal/remington-700-short-action-vs-long-action-stock-fit-what-buyers-get-wrong' },
          { label: 'Thingiverse R700 Chassis', url: 'https://www.thingiverse.com/thing:7036947' }
        ]
      },
      rem700la: {
        id: 'rem700la', category: 'Modern Centerfire Bolt', make: 'Remington', name: 'Remington 700 Long Action',
        subtitle: 'Standard Long-Action Bolt (.30-06 / .270 Win)', caliber: '.30-06', actionFamily: 'turn_bolt',
        actionType: '2-Lug Push-Feed Turn-Bolt', barrelLength: 24.0, overallLength: 44.5, bareWeight: '7.50 lb',
        breechOD: 1.20, midBarrelOD: 0.82, muzzleOD: 0.65, receiverWidth: 1.35, receiverLength: 8.75,
        defaultPreset: 'classic_sporter',
        defaults: { lop: 13.50, dropComb: 0.45, dropHeel: 0.85, castOff: 0.0, forendLength: 12.25, forendWidth: 1.55, gripDepth: 1.25, gripAngle: 54, pitch: 3.5, cheekRelief: 0.15, padThick: 0.75, cheekStyle: 'shadowline', forendTip: 'ebony' },
        xrayFlagLabel: 'R700 LA 7.350" Screw Spacing (1/4"-28) & 1.350" Cylindrical Receiver',
        flags: [{ id: 'FLAG 1', title: '7.350" Long-Action Footprint', detail: '7.350" center-to-center action screw spacing; distinct inlet footprint from Short Action.' }],
        specsTable: [
          ['Action Screw Spacing', '7.350" C-to-C (1/4"-28 SHCS)', 'Verified', 'WOOX / MDT'],
          ['Receiver Outer Diameter', '1.350" Cylindrical', 'Verified', 'WOOX']
        ],
        sources: [{ label: 'WOOX R700 Fit Guide', url: 'https://wooxstore.com/blogs/woox-journal/remington-700-short-action-vs-long-action-stock-fit-what-buyers-get-wrong' }]
      },
      tikkat3x: {
        id: 'tikkat3x', category: 'Modern Centerfire Bolt', make: 'Tikka (Sako)', name: 'Tikka T3x Hunter / Superlite',
        subtitle: 'Finnish Universal-Length Bolt (.243 / .308 / 6.5 CM)', caliber: '.243 Win', actionFamily: 'turn_bolt',
        actionType: '2-Lug Flat-Bottom Turn-Bolt', barrelLength: 22.4, overallLength: 42.6, bareWeight: '6.4 lb',
        breechOD: 1.15, midBarrelOD: 0.78, muzzleOD: 0.62, receiverWidth: 1.26, receiverLength: 8.10,
        defaultPreset: 'classic_sporter',
        defaults: { lop: 13.50, dropComb: 0.45, dropHeel: 0.80, castOff: 0.0, forendLength: 11.75, forendWidth: 1.52, gripDepth: 1.30, gripAngle: 58, pitch: 3.0, cheekRelief: 0.15, padThick: 0.65, cheekStyle: 'shadowline', forendTip: 'rounded' },
        xrayFlagLabel: 'Tikka T3x Flat-Bottom Receiver, Modular Steel Recoil Lug & M6-1.0 Screws',
        flags: [{ id: 'FLAG 1', title: 'Universal Action Length & M6-1.0 Metric Screws', detail: 'All Tikka T3/T3x calibers share one external receiver footprint using M6-1.0 x 20mm action screws and a drop-in steel recoil lug.' }],
        specsTable: [
          ['Barrel Length', '22.4"', 'Verified', 'Sako Global T3x'],
          ['Overall Length', '42.6"', 'Verified', 'Sako Global T3x'],
          ['Action Screws', 'M6-1.0 x 20mm SHCS', 'Verified', 'MDT Action Screws']
        ],
        sources: [{ label: 'Sako Global T3x', url: 'https://www.sako.global/rifle/t3x-superlite' }]
      },
      savage110: {
        id: 'savage110', category: 'Modern Centerfire Bolt', make: 'Savage Arms', name: 'Savage Model 110 (3rd Gen SA)',
        subtitle: 'Center-Feed Floating-Head Bolt (.243 / .308 Win)', caliber: '.243 Win', actionFamily: 'turn_bolt',
        actionType: '2-Lug Floating-Head Turn-Bolt', barrelLength: 22.0, overallLength: 42.25, bareWeight: '7.1 lb',
        breechOD: 1.18, midBarrelOD: 0.80, muzzleOD: 0.64, receiverWidth: 1.35, receiverLength: 7.80,
        defaultPreset: 'thumbhole',
        defaults: { lop: 13.50, dropComb: 0.38, dropHeel: 0.80, castOff: 0.0, forendLength: 11.75, forendWidth: 1.78, gripDepth: 1.55, gripAngle: 66, pitch: 2.5, cheekRelief: 0.20, padThick: 0.70, cheekStyle: 'rollover', forendTip: 'rounded' },
        xrayFlagLabel: 'Savage 110 3rd Gen 4.400" SA Screw Spacing & Barrel Nut Clearance',
        flags: [{ id: 'FLAG 1', title: '4.400" SA vs 5.062" LA Screw Spacing', detail: '3rd Gen (2006+) Short Action uses 4.400" center-to-center spacing (30-35 in-lb torque); barrel channel must clear the external Savage barrel nut.' }],
        specsTable: [
          ['Action Screw Spacing', '4.400" (3rd Gen SA) / 5.062" (LA)', 'Verified', 'Savage Shooters Wiki'],
          ['Action Screw Torque', '30-35 in-lb (1/4"-28)', 'Verified', 'WOOX / MDT']
        ],
        sources: [{ label: 'Savage 110 Action Guide', url: 'https://www.reddit.com/r/savageshooters/wiki/actionid/' }]
      },
      mauser98: {
        id: 'mauser98', category: 'Military Bolt & Rimfire', make: 'Mauser', name: 'Mauser Karabiner 98k (Model 98)',
        subtitle: 'Large-Ring Controlled-Feed Military Sporter (7.92x57mm)', caliber: '7.92x57mm', actionFamily: 'turn_bolt',
        actionType: 'Controlled-Feed Turn-Bolt', barrelLength: 23.62, overallLength: 43.70, bareWeight: '8.6 lb',
        breechOD: 1.14, midBarrelOD: 0.90, muzzleOD: 0.61, receiverWidth: 1.41, receiverLength: 8.65,
        defaultPreset: 'classic_sporter',
        defaults: { lop: 13.75, dropComb: 0.45, dropHeel: 0.95, castOff: 0.0, forendLength: 11.75, forendWidth: 1.52, gripDepth: 1.25, gripAngle: 52, pitch: 3.5, cheekRelief: 0.20, padThick: 0.75, cheekStyle: 'shadowline', forendTip: 'ebony' },
        xrayFlagLabel: 'Mauser 98 Large-Ring 1.410" OD & 7.92x57mm Staggered Box Mag',
        flags: [{ id: 'FLAG 1', title: 'GrabCAD Blueprint Reference Match', detail: 'Same 7.92x57mm chambering as the M95M; genuine SolidWorks/STEP K98k stock models are available on GrabCAD for contour comparison.' }],
        specsTable: [
          ['Cartridge', '7.92x57mm Mauser', 'Verified', 'Wikipedia K98k'],
          ['Barrel Length', '23.62" (600 mm)', 'Verified', 'Wikipedia K98k'],
          ['Overall Length', '43.70" (1110 mm)', 'Verified', 'Wikipedia K98k'],
          ['Rear Sight Barrel Journal', '0.900" OD', 'Verified', 'Canadian Gun Nutz']
        ],
        sources: [
          { label: 'Karabiner 98k Wiki', url: 'https://en.wikipedia.org/wiki/Karabiner_98k' },
          { label: 'GrabCAD K98k Stock STEP', url: 'https://grabcad.com/library/mauser-k98k-stock-unfinished-1' }
        ]
      },
      mosin9130: {
        id: 'mosin9130', category: 'Military Bolt & Rimfire', make: 'Tula / Izhevsk', name: 'Mosin-Nagant M91/30',
        subtitle: 'Split-Bridge Military Bolt Rifle (7.62x54mmR)', caliber: '7.62x54R', actionFamily: 'turn_bolt',
        actionType: 'Split-Bridge Turn-Bolt', barrelLength: 28.75, overallLength: 48.50, bareWeight: '8.75 lb (4.0 kg)',
        breechOD: 1.16, midBarrelOD: 0.78, muzzleOD: 0.60, receiverWidth: 1.24, receiverLength: 7.60,
        defaultPreset: 'classic_sporter',
        defaults: { lop: 13.50, dropComb: 0.48, dropHeel: 1.05, castOff: 0.0, forendLength: 12.5, forendWidth: 1.56, gripDepth: 1.20, gripAngle: 52, pitch: 3.5, cheekRelief: 0.15, padThick: 0.75, cheekStyle: 'shadowline', forendTip: 'rounded' },
        xrayFlagLabel: 'Mosin M91/30 Deep Fixed Box Magazine & Cross-Bolt Recoil Lug',
        flags: [{ id: 'FLAG 1', title: 'Long 28.75" Barrel & Deep Fixed Mag', detail: 'Requires deep bottom-metal mortising for the 5-round fixed box magazine (STEP model linked on GrabCAD).' }],
        specsTable: [
          ['Barrel Length', '28.75" (730 mm)', 'Verified', 'Wikipedia / KG Armoury'],
          ['Overall Length', '48.50" (1232 mm)', 'Verified', 'Wikipedia / KG Armoury'],
          ['Bare Weight', '8.75 lb (4.0 kg)', 'Verified', 'KG Armoury']
        ],
        sources: [
          { label: 'Mosin-Nagant Wiki', url: 'https://en.wikipedia.org/wiki/Mosin%E2%80%93Nagant' },
          { label: 'GrabCAD Mosin Mag STEP', url: 'https://grabcad.com/library/mosin-nagant-magazine-step-1' }
        ]
      },
      enfield4: {
        id: 'enfield4', category: 'Military Bolt & Rimfire', make: 'Royal Small Arms', name: 'Lee-Enfield No. 4 Mk I',
        subtitle: 'Rear-Locking 10-Rd Military Bolt (.303 British)', caliber: '.303 Brit', actionFamily: 'turn_bolt',
        actionType: 'Rear-Locking Turn-Bolt', barrelLength: 25.20, overallLength: 44.50, bareWeight: '8.8–9.25 lb',
        breechOD: 1.25, midBarrelOD: 0.80, muzzleOD: 0.62, receiverWidth: 1.28, receiverLength: 7.50,
        defaultPreset: 'english_straight',
        defaults: { lop: 13.25, dropComb: 0.58, dropHeel: 1.25, castOff: 0.0, forendLength: 11.5, forendWidth: 1.48, gripDepth: 0.30, gripAngle: 42, pitch: 4.0, cheekRelief: 0.0, padThick: 0.45, cheekStyle: 'none', forendTip: 'ebony' },
        xrayFlagLabel: 'Lee-Enfield No. 4 Two-Piece Butt/Forend & 31.75mm Breech OD',
        flags: [{ id: 'FLAG 1', title: 'Two-Piece Stock Socket & 31.75mm Breech', detail: 'Uses a buttstock socket bolt separate from the forend; 31.75 mm barrel breech OD (Lothar Walther contour).' }],
        specsTable: [
          ['Barrel Length', '25.2" (640.84 mm)', 'Verified', 'The Mag Life / Lothar Walther'],
          ['Overall Length', '44.5"', 'Verified', 'The Mag Life / Guns & Ammo'],
          ['Bare Weight', '8.8–9.25 lb', 'Verified', 'The Mag Life']
        ],
        sources: [{ label: 'No. 4 Mk I Specs', url: 'https://gunmagwarehouse.com/blog/the-no-4-mk-i-lee-enfield-a-trip-to-the-range/' }]
      },
      ruger1022: {
        id: 'ruger1022', category: 'Military Bolt & Rimfire', make: 'Sturm, Ruger', name: 'Ruger 10/22 Carbine',
        subtitle: 'Rotary-Magazine Rimfire Semi-Auto (.22 LR)', caliber: '.22 LR', actionFamily: 'rimfire',
        actionType: 'Blowback Semi-Auto', barrelLength: 18.50, overallLength: 37.00, bareWeight: '5.0 lb (2.3 kg)',
        breechOD: 0.92, midBarrelOD: 0.72, muzzleOD: 0.56, receiverWidth: 1.24, receiverLength: 6.10,
        defaultPreset: 'thumbhole',
        defaults: { lop: 13.50, dropComb: 0.40, dropHeel: 0.85, castOff: 0.0, forendLength: 9.75, forendWidth: 1.50, gripDepth: 1.45, gripAngle: 64, pitch: 2.5, cheekRelief: 0.16, padThick: 0.50, cheekStyle: 'rollover', forendTip: 'rounded' },
        xrayFlagLabel: 'Ruger 10/22 Single Takedown Screw (20-25 in-lb) & V-Block Barrel Mount',
        flags: [{ id: 'FLAG 1', title: 'Most Widely 3D-Printed Rifle Stock Platform', detail: 'Single takedown screw (20-25 in-lb) with flush 10-round rotary mag; dozens of open-source printable STLs on Thingiverse and Printables.' }],
        specsTable: [
          ['Barrel Length', '18.5" (470 mm)', 'Verified', 'Wikipedia Ruger 10/22'],
          ['Overall Length', '37.0" (940 mm)', 'Verified', 'Wikipedia Ruger 10/22'],
          ['Bare Weight', '5.0 lb (2.3 kg)', 'Verified', 'Wikipedia Ruger 10/22'],
          ['Action Screw Torque', '20-25 in-lb (Single Takedown)', 'Verified', 'WOOX Torque Guide']
        ],
        sources: [
          { label: 'Ruger 10/22 Wiki', url: 'https://en.wikipedia.org/wiki/Ruger_10/22' },
          { label: 'Printables 10/22 STLs', url: 'https://www.printables.com/tag/ruger1022' }
        ]
      }
    };

    // Tag M95M & VL63 with category & actionFamily cleanly
    RIFLE_PROFILES.m95m.category = 'Straight-Pull'; RIFLE_PROFILES.m95m.make = 'Steyr-Mannlicher'; RIFLE_PROFILES.m95m.actionFamily = 'm95m';
    RIFLE_PROFILES.vl63.category = 'Lever-Action'; RIFLE_PROFILES.vl63.make = 'Sako'; RIFLE_PROFILES.vl63.actionFamily = 'lever';
    Object.values(RIFLE_PROFILES).forEach(r => { r.canadianClass = 'Non-Restricted'; });

    // Representative Canadian Restricted & Prohibited Reference Platforms (per RCMP / Public Safety Canada)
    RIFLE_PROFILES.restricted_sbr = {
      id: 'restricted_sbr', category: 'Restricted Reference', make: 'RCMP Threshold', name: 'Semi-Auto Centerfire (<470mm / 18.5" Bbl)',
      subtitle: 'Canadian Restricted Long-Gun Reference', caliber: 'Centerfire', actionFamily: 'turn_bolt', canadianClass: 'Restricted',
      actionType: 'Semi-Auto Centerfire (<18.5" Bbl)', barrelLength: 16.0, overallLength: 35.5, bareWeight: '6.8 lb',
      breechOD: 1.15, midBarrelOD: 0.78, muzzleOD: 0.65, receiverWidth: 1.32, receiverLength: 7.4,
      defaultPreset: 'benchrest',
      defaults: { lop: 13.5, dropComb: 0.35, dropHeel: 0.55, castOff: 0.0, forendLength: 10.5, forendWidth: 1.75, gripDepth: 1.55, gripAngle: 68, pitch: 2.0, cheekRelief: 0.12, padThick: 0.50, cheekStyle: 'rollover', forendTip: 'rounded' },
      xrayFlagLabel: 'RCMP Restricted Class: Semi-Auto Centerfire <470 mm (18.5") Barrel or <660 mm (26") Folded OAL',
      flags: [{ id: 'RCMP RULE', title: '470 mm Barrel & 660 mm Folded OAL Thresholds', detail: 'Non-prohibited semi-auto centerfire rifles with barrels under 470 mm (18.5"), or rifles fireable when folded/telescoped below 660 mm (26") OAL, are Restricted in Canada.' }],
      specsTable: [['Barrel Threshold', '< 470 mm (18.5") Semi-Auto Centerfire', 'Verified', 'RCMP Classes of Firearms'], ['Folded OAL Threshold', '< 660 mm (26") Fireable', 'Verified', 'RCMP Classes of Firearms']],
      sources: [{ label: 'RCMP Classes of Firearms', url: 'https://rcmp.ca/en/firearms/classes-firearms/classes-firearms-canada' }]
    };
    RIFLE_PROFILES.prohibited_m14 = {
      id: 'prohibited_m14', category: 'Prohibited Reference', make: 'Prescribed OIC', name: 'M14 / Ruger Mini-14 / AR-15 / Vz.58 (Prohibited)',
      subtitle: 'Canadian Prescribed Prohibited Reference (May 1, 2020 OIC)', caliber: '7.62x51 / 5.56', actionFamily: 'turn_bolt', canadianClass: 'Prohibited',
      actionType: 'Prescribed Prohibited Semi-Auto', barrelLength: 22.0, overallLength: 44.3, bareWeight: '9.2 lb',
      breechOD: 1.22, midBarrelOD: 0.80, muzzleOD: 0.66, receiverWidth: 1.38, receiverLength: 8.2,
      defaultPreset: 'classic_sporter',
      defaults: { lop: 13.25, dropComb: 0.45, dropHeel: 0.85, castOff: 0.0, forendLength: 12.0, forendWidth: 1.62, gripDepth: 1.10, gripAngle: 48, pitch: 3.0, cheekRelief: 0.0, padThick: 0.50, cheekStyle: 'none', forendTip: 'rounded' },
      xrayFlagLabel: 'RCMP Prohibited Class: Prescribed Make/Model (OIC), Altered <660mm/<457mm, >=20mm Bore, or >10,000 J',
      flags: [{ id: 'RCMP OIC', title: 'Prescribed Prohibited Reference Only', detail: 'Includes AR-15/M16/AR-10, Ruger Mini-14, M14, Vz.58, AK-47, XCR, CZ Scorpion, SIG MCX/MPX, Swiss Arms SG550/551, >10,000 J (.50 BMG), >=20mm bore, and altered <660mm/<457mm rifles. Verify specific variants on the official RCMP FRT.' }],
      specsTable: [['Classification', 'Prohibited (Prescribed by Regulation / OIC)', 'Verified', 'Public Safety Canada / RCMP'], ['Altered Rifle Threshold', '< 660 mm OAL or < 457 mm (18") Cut Barrel', 'Verified', 'RCMP Classes of Firearms']],
      sources: [
        { label: 'Public Safety Canada List', url: 'https://www.publicsafety.gc.ca/cnt/cntrng-crm/frrms/bp-en.aspx' },
        { label: 'RCMP FRT Portal', url: 'https://rcmp.ca/en/firearms/firearms-reference-table' }
      ]
    };

    RIFLE_PROFILES.ag42b = {
      id: 'ag42b', category: 'Prohibited Reference', make: 'Carl Gustafs / Ljungman', name: 'Swedish Ljungman AG42-B (Ag m/42B)',
      subtitle: 'Direct-Impingement Semi-Auto Rifle (6.5x55mm Swedish)', caliber: '6.5x55mm', actionFamily: 'ag42b', canadianClass: 'Prohibited',
      actionType: 'Direct Impingement Semi-Auto (Tilting Bolt)', barrelLength: 24.5, overallLength: 47.8, bareWeight: '10.4 lb (4.71 kg)',
      breechOD: 1.24, midBarrelOD: 0.84, muzzleOD: 0.65, receiverWidth: 1.48, receiverLength: 9.2,
      defaultPreset: 'mannlicher',
      defaults: { lop: 13.5, dropComb: 0.48, dropHeel: 1.15, castOff: 0.0, forendLength: 18.5, forendWidth: 1.66, gripDepth: 1.05, gripAngle: 46, pitch: 3.5, cheekRelief: 0.0, padThick: 0.25, cheekStyle: 'none', forendTip: 'mannlicher_cap' },
      xrayFlagLabel: 'AG42-B Direct-Impingement Gas Tube, Sliding Top Cover & 10-Rd Box Mag (Prohibited Canada Mar 7, 2025 SOR/2025-86)',
      flags: [
        { id: 'CANADA OIC', title: 'Prohibited in Canada (March 7, 2025 — SOR/2025-86)', detail: 'Explicitly listed under SOR/98-462 ("Ljungman AG42, AG42B, Hakim") as of March 7, 2025. Reference specifications only.' },
        { id: 'MECHANISM', title: 'Direct-Impingement Gas Tube & Sliding Top Cover', detail: 'Features a full-length steel gas tube above the 24.5" barrel feeding a tilting bolt under a sliding receiver cover with conical grasping knobs and rubber brass deflector (1953 m/42B update).' }
      ],
      specsTable: [
        ['Cartridge & Bore', '6.5x55mm Swedish (6.71 mm / 0.264" groove)', 'Verified', 'Wikipedia Ag m/42'],
        ['Barrel Length', '24.5" (622 mm)', 'Verified', 'Wikipedia Ag m/42'],
        ['Overall Length', '47.8" (1,214 mm)', 'Verified', 'Wikipedia Ag m/42'],
        ['Bare Weight', '10.4 lb (4.71 kg) unloaded', 'Verified', 'Wikipedia Ag m/42'],
        ['Feed System', '10-rd Detachable Box (Stripper-Clip Loaded)', 'Verified', 'Ag m/42B Manual'],
        ['Canadian Classification', 'Prohibited (SOR/2025-86, Mar 7, 2025)', 'Verified', 'Public Safety Canada / SOR/98-462']
      ],
      sources: [
        { label: 'Wikipedia Ag m/42', url: 'https://en.wikipedia.org/wiki/Automatgev%C3%A4r_m/42' },
        { label: 'Canada.ca Mar 7 2025 List', url: 'https://www.canada.ca/en/public-safety-canada/news/2025/03/government-of-canada-prohibits-additional-assault-style-firearms.html' },
        { label: 'Ag m/42B Manual PDF', url: 'http://pdf.textfiles.com/manuals/FIREARMS/ljungmann_ag_42b.pdf' },
        { label: 'Göta Vapen Parts Guide', url: 'https://www.gotavapen.se/gota/artiklar/ag42/ag42eng2.htm' }
      ]
    };

    const SCHEMATICS_CATALOG = [
      { rifle: 'Steyr-Mannlicher M95 / M95M', site: 'Wikimedia Commons', title: 'Kromar M.95 Official Technical Blueprint', notes: 'Side/top elevations, open & closed bolt longitudinal cutaways, and exploded bolt/trigger/sear parts.', url: 'https://commons.wikimedia.org/wiki/File:Mannlicher_M95_-_Kromar.jpg' },
      { rifle: 'Steyr-Mannlicher M95', site: 'Action Cutaway', title: 'Physical M95 Action & Trigger Cutaway Photo', notes: 'Real sectioned action revealing mainspring, recoil lug, action screws, trigger blade, sear & follower.', url: 'https://www.reddit.com/r/ThingsCutInHalfPorn/comments/5019ij/steyr_m95/' },
      { rifle: 'Sako VL63 Finnwolf (.243)', site: 'Cornell Publications', title: 'Sako VL63 Operations Manual & Exploded View', notes: '4-page factory reprint ($8.69 PDF/Print) with full-page exploded mechanism view & stock removal steps.', url: 'https://cornellpubs.com/product/1870/' },
      { rifle: 'Mauser K98k (Model 98)', site: 'American Rifleman', title: '42-Part Isometric Exploded Parts Diagram', notes: 'Numbered 42-part legend covering bolt, receiver, recoil lug, stock, floorplate, sear & trigger.', url: 'https://www.americanrifleman.org/content/exploded-view-mauser-k98k/' },
      { rifle: 'Remington 700 BDL', site: 'MidwayUSA', title: '59-Part Exploded Blueprint Schematic', notes: 'Full receiver, bolt, trigger group, magazine box, action screws & stock schematic.', url: 'https://www.midwayusa.com/schematics/remington-700-bdl' },
      { rifle: 'Mosin-Nagant M91/30', site: 'Wikimedia Commons', title: 'Mosin-Nagant Longitudinal Cross-Section', notes: 'Historical blueprint schematic of receiver, bolt & fixed magazine.', url: 'https://commons.wikimedia.org/wiki/File:Mosin_nagant_schematic.jpg' },
      { rifle: 'Ruger 10/22', site: 'MidwayUSA / Ruger', title: 'Ruger 10/22 Factory Exploded Schematic', notes: 'Complete exploded view of receiver, bolt, trigger housing & 10-rd rotary magazine.', url: 'https://www.midwayusa.com/schematics/ruger-10-22' },
      { rifle: 'Swedish Ljungman AG42-B', site: 'Manual PDF / Göta Vapen', title: 'Automatgevär m/42B Manual & Parts Breakdown', notes: 'Translated Swedish manual covering direct-impingement function, sliding cover, tilting bolt & field stripping.', url: 'http://pdf.textfiles.com/manuals/FIREARMS/ljungmann_ag_42b.pdf' }
    ];

    const CAD_3D_PRINT_SOURCES = [
      { rifle: 'Mauser K98k', site: 'GrabCAD', title: 'Mauser K98K Stock unfinished (SolidWorks / STEP)', notes: 'Modeled from genuine Mauser blueprints; same 7.92x57mm sporter era as Steyr M95M.', url: 'https://grabcad.com/library/mauser-k98k-stock-unfinished-1' },
      { rifle: 'Mauser 98', site: 'GrabCAD', title: 'Mauser 98 Stock & Action Collection (STL / STEP)', notes: 'Receiver, bolt, barrel band, and stock reference meshes.', url: 'https://grabcad.com/library/mauser-98-stock-1' },
      { rifle: 'Remington 700 SA', site: 'Thingiverse', title: 'HWW Printed Remington 700 SA Chassis Stock (STL)', notes: 'Field-tested in PETG-CF (6Nm torque); 6.500" SA spacing matches VL63 nominal baseline.', url: 'https://www.thingiverse.com/thing:7036947' },
      { rifle: 'Remington 700', site: 'GrabCAD', title: 'Remington 700 Complete Assembly (SLDPRT / SLDASM)', notes: '16-file multi-part assembly (stock, barrel, trigger box, scope).', url: 'https://grabcad.com/library/remington-700-1/files' },
      { rifle: 'Remington 700 SA', site: 'GrabCAD', title: 'Folding Aluminum Stock - Short Action', notes: 'Short-action chassis bedding & AICS mag well reference.', url: 'http://grabcad.com/library/folding-aluminum-stock-short-action' },
      { rifle: 'Remington 700', site: 'Printables', title: 'MDT Field Stock Arca Rail (STL)', notes: 'Forend Arca rail accessory profile for modern field stocks.', url: 'https://www.printables.com/model/1483382-mdt-field-stock-arca-rail-remington-700' },
      { rifle: 'Mosin-Nagant', site: 'GrabCAD', title: 'Mosin Nagant Magazine STEP', notes: 'Closed-bottom military fixed magazine box reference geometry.', url: 'https://grabcad.com/library/mosin-nagant-magazine-step-1' },
      { rifle: 'Ruger 10/22', site: 'Thingiverse', title: 'Ruger 10/22 Printable Stock (WarHawk8080)', notes: 'Multi-section printable rifle stock joinery reference.', url: 'https://www.thingiverse.com/thing:3257509' },
      { rifle: 'Ruger 10/22', site: 'Printables', title: 'Ruger 10/22 3D Printable Stock Collection', notes: 'Community sporter, railed, and modular buttstock STLs.', url: 'https://www.printables.com/tag/ruger1022' }
    ];

const EXTRA_SLIDER_DEFS_V78 = [
  { key: 'steelSeatX', label: 'Steel Seat Fore / Aft (X)', min: -2.0, max: 2.0, step: 0.02, unit: 'in' },
  { key: 'steelSeatY', label: 'Steel Seat Up / Down (Y)', min: -0.75, max: 0.75, step: 0.01, unit: 'in' },
  { key: 'steelSeatZ', label: 'Steel Seat Windage (Z)', min: -0.35, max: 0.35, step: 0.005, unit: 'in' },
  { key: 'steelSeatPitch', label: 'Steel Seat Pitch (deg)', min: -4.0, max: 4.0, step: 0.1, unit: 'deg' },
  { key: 'freeFloat', label: 'Barrel Channel Free-Float', min: 0.0, max: 0.12, step: 0.005, unit: 'in' },
  { key: 'receiverStockWidth', label: 'Receiver Stock Width (Z)', min: 1.35, max: 2.60, step: 0.02, unit: 'in' },
  { key: 'receiverStockDepth', label: 'Receiver Belly Depth (Y)', min: 1.20, max: 2.60, step: 0.05, unit: 'in' },
  { key: 'forendDepth', label: 'Forend Vertical Depth (Y)', min: 0.90, max: 2.50, step: 0.05, unit: 'in' },
  { key: 'wristWidth', label: 'Wrist Horizontal Width (Z)', min: 0.80, max: 1.80, step: 0.02, unit: 'in' },
  { key: 'wristHeight', label: 'Wrist Vertical Thickness (Y)', min: 1.10, max: 2.40, step: 0.05, unit: 'in' },
  { key: 'buttWidth', label: 'Buttstock Width (Z)', min: 1.10, max: 2.20, step: 0.02, unit: 'in' },
  { key: 'buttHeight', label: 'Buttplate Vertical Height (Y)', min: 4.00, max: 5.80, step: 0.05, unit: 'in' },
  { key: 'cheekBoxiness', label: 'Receiver Cheek Flatness', min: 1.8, max: 5.5, step: 0.1, unit: '' },
  { key: 'sidewallTarget', label: 'Receiver Sidewall Target', min: 0.18, max: 0.45, step: 0.01, unit: 'in' },
  { key: 'wristPinch', label: 'Wrist Pinch / Taper', min: 0.0, max: 0.30, step: 0.02, unit: 'in' },
  { key: 'palmSwell', label: 'Grip Palm Swell', min: 0.0, max: 0.25, step: 0.01, unit: 'in' },
  { key: 'toeDrop', label: 'Toe / Bag-Rider Sweep', min: -0.60, max: 0.80, step: 0.05, unit: 'in' }
];

const DEFAULT_EXTRA_PARAMS_V78 = {
  steelSeatX: 0.0, steelSeatY: 0.0, steelSeatZ: 0.0, steelSeatPitch: 0.0, freeFloat: 0.040,
  receiverStockWidth: 1.60, receiverStockDepth: 1.54, forendDepth: 1.20,
  wristWidth: 1.08, wristHeight: 1.42, buttWidth: 1.46, buttHeight: 4.72,
  cheekBoxiness: 2.3, sidewallTarget: 0.20, wristPinch: 0.14, palmSwell: 0.0, toeDrop: 0.0, photoBlend: 0, lop: 13.5, castOff: 0.0
};


    const STOCK_PRESETS = {
      oem_factory: {
        name: 'OEM Factory Stock',
        tag: 'Model-Specific Factory Configuration',
        desc: 'Automatically configures comb geometry, forend length, LOP, and finish to match the active firearm\'s original OEM factory stock.',
        combType: 'straight',
        thumbhole: false,
        chassis: false,
        params: { dropComb: 0.36, dropHeel: 0.68, castOff: 0.0, forendLength: 11.5, forendWidth: 1.36, gripDepth: 0.98, gripAngle: 48, pitch: 3.5, cheekRelief: 0.18, padThick: 0.70, cheekStyle: 'shadowline', forendTip: 'rounded', forendDepth: 1.2, buttHeight: 4.72, buttWidth: 1.46, wristWidth: 1.08, wristHeight: 1.42, cheekBoxiness: 2.2}
      },
      monte_carlo: {
        name: 'Monte Carlo Sporter',
        profileFamily: 'monte_carlo',
        tag: 'Scoped Ergonomics (VL63 Factory)',
        desc: 'Raised parallel comb shelf with a distinct rear step-down to the heel. Elevates eye alignment cleanly to telescopic optics while keeping buttplate shoulder seating low.',
        combType: 'monte_carlo',
        thumbhole: false,
        params: { dropComb: 0.28, dropHeel: 1.08, castOff: 0.0, forendLength: 11.25, forendWidth: 1.36, gripDepth: 1.04, gripAngle: 50, pitch: 3.5, cheekRelief: 0.30, padThick: 0.55, cheekStyle: 'rollover', forendTip: 'ebony', forendDepth: 1.2, buttHeight: 4.75, buttWidth: 1.48, wristWidth: 1.08, wristHeight: 1.42, cheekBoxiness: 2.3}
      },
      bavarian_hogback: {
        name: 'European / Bavarian Hogback',
        profileFamily: 'bavarian_hogback',
        tag: 'Alpine Open-Sight & Driven Hunt',
        desc: 'Distinctive arched "swine-back" comb that drops rapidly toward the heel, paired with a sculpted Bavarian double-rabbet cheekpiece and curved Schnabel forend tip.',
        combType: 'hogback',
        thumbhole: false,
        params: { dropComb: 0.38, dropHeel: 1.45, castOff: 0.0, wristWidth: 1.04, forendLength: 11.0, forendWidth: 1.3, gripDepth: 1.04, gripAngle: 48, pitch: 4.5, cheekRelief: 0.34, padThick: 0.35, cheekStyle: 'bavarian', forendTip: 'schnabel', forendDepth: 1.16, wristHeight: 1.38, buttHeight: 4.68, cheekBoxiness: 2.2}
      },
      mannlicher: {
        name: 'Mannlicher Full-Length (Stutzen)',
        profileFamily: 'mannlicher',
        tag: 'Classic Full-Stock Carbine',
        desc: 'Continuous full-length forend extending to a steel nose cap near the muzzle, giving classic European balance, barrel protection, and unmistakable silhouette.',
        combType: 'hogback',
        thumbhole: false,
        params: { dropComb: 0.4, dropHeel: 1.15, castOff: 0.0, wristWidth: 1.06, forendLength: 20.5, forendWidth: 1.26, gripDepth: 0.98, gripAngle: 46, pitch: 3.5, cheekRelief: 0.26, padThick: 0.25, cheekStyle: 'bavarian', forendTip: 'mannlicher_cap', forendDepth: 1.15, wristHeight: 1.38, buttHeight: 4.65, cheekBoxiness: 2.2}
      },
      thumbhole: {
        name: 'Thumbhole Sporter / Varmint',
        chassisArchitecture: 'thumbhole_extruded',
        tag: 'Precision Offhand & Bench',
        desc: 'Vertical ergonomic pistol grip with an enclosed thumbhole cutout and lower bridge strut. Reduces wrist torque for crisp trigger break paired with a wider beavertail forend.',
        combType: 'monte_carlo',
        thumbhole: true,
        params: { dropComb: 0.32, dropHeel: 0.68, castOff: 0.0, forendLength: 12.25, forendWidth: 1.72, gripDepth: 1.48, gripAngle: 70, pitch: 2.0, cheekRelief: 0.24, padThick: 0.75, cheekStyle: 'rollover', forendTip: 'rounded', forendDepth: 1.38, buttHeight: 4.75}
      },
      benchrest: {
        name: 'Precision / Tactical Benchrest',
        profileFamily: 'benchrest',
        tag: 'Sandbag Tracking & Prone',
        desc: 'Wide flat-bottomed forend (2.25"+) for front rest tracking, near-vertical grip, high straight comb for large-objective scopes, and a flat rear bag-rider toe line.',
        combType: 'benchrest',
        thumbhole: false,
        params: { dropComb: 0.26, dropHeel: 0.34, castOff: 0.0, forendLength: 13.0, forendWidth: 2.1, gripDepth: 1.55, gripAngle: 74, pitch: 1.0, cheekRelief: 0.15, padThick: 0.85, cheekStyle: 'rollover', forendTip: 'rounded', forendDepth: 1.36, buttHeight: 4.72}
      },
      english_straight: {
        name: 'English Straight Grip (Express)',
        profileFamily: 'english_straight',
        tag: 'Fast-Handling Upland & Brush',
        desc: 'Trim straight wrist with no pistol grip projection, slender splinter forend, and brisk pointability for quick snap-shooting in heavy timber.',
        combType: 'straight',
        thumbhole: false,
        params: { dropComb: 0.46, dropHeel: 1.05, castOff: 0.0, wristWidth: 1.02, forendLength: 10.0, forendWidth: 1.18, gripDepth: 0, gripAngle: 34, pitch: 4.0, cheekRelief: 0.0, padThick: 0.25, cheekStyle: 'none', forendTip: 'rounded', forendDepth: 1.1, wristHeight: 1.32, buttHeight: 4.6, cheekBoxiness: 2}
      },
      prs_crossover: {
        name: 'Precision Rifle / PRS Crossover',
        profileFamily: 'benchrest',
        tag: 'Modern Match & Long-Range',
        desc: 'Vertical pistol grip, hardware-adjustable cheek riser with dual guide posts, flat bag-rider toe line, and wide flat-bottomed forend.',
        combType: 'benchrest',
        thumbhole: false,
        adjCheekRiser: true,
        flatForendBelly: true,
        bagRiderHook: true,
        params: { dropComb: 0.22, dropHeel: 0.28, castOff: 0.0, forendLength: 13.25, forendWidth: 1.98, gripDepth: 1.55, gripAngle: 78, pitch: 0.8, cheekRelief: 0.20, padThick: 0.85, cheekStyle: 'none', forendTip: 'rounded', forendDepth: 1.38, buttHeight: 4.75}
      },
      modern_chassis: {
        name: 'Modern Modular Chassis (Billet + AR Grip)',
        chassisArchitecture: 'billet_chassis',
        tag: 'CNC Billet Chassis System',
        desc: 'CNC-machined billet aluminum bedding cradle with detachable vertical AR grip, skeletonized adjustable buttstock, cheek riser & M-LOK forend.',
        combType: 'benchrest',
        thumbhole: false,
        chassis: true,
        adjCheekRiser: true,
        params: { dropComb: 0.18, dropHeel: 0.22, castOff: 0.0, forendLength: 12.75, forendWidth: 1.85, gripDepth: 1.75, gripAngle: 74, pitch: 0.5, cheekRelief: 0.0, padThick: 0.75, cheekStyle: 'none', forendTip: 'rounded' }
      },
      adj_comb_sporter: {
        name: 'Adjustable-Comb Sporter / Hunter',
        chassisArchitecture: 'adjustable_composite',
        tag: 'Modern Scoped Hybrid',
        desc: 'Classic hunting sporter profile upgraded with a hardware-elevated cheek riser & dual locking thumbwheels for high-ring optic alignment.',
        combType: 'straight',
        thumbhole: false,
        adjCheekRiser: true,
        params: { dropComb: 0.34, dropHeel: 0.66, castOff: 0.0, forendLength: 11.5, forendWidth: 1.4, gripDepth: 1.05, gripAngle: 52, pitch: 3.5, cheekRelief: 0.18, padThick: 0.75, cheekStyle: 'shadowline', forendTip: 'ebony', forendDepth: 1.24, buttHeight: 4.75, cheekBoxiness: 2.5}
      },
      military_m95: {
        name: 'Original Military M95 / M95M Full Stock',
        profileFamily: 'military_full',
        tag: 'Historical Military Issue',
        desc: 'Straight military wrist, full-length barrel channel with upper wooden handguard, #508330 front bayonet band, #508460 middle band & #508480 steel buttplate.',
        combType: 'straight',
        thumbhole: false,
        militaryFull: true,
        params: { dropComb: 0.48, dropHeel: 1.1, castOff: 0.0, forendLength: 19.5, forendWidth: 1.34, gripDepth: 0.25, gripAngle: 40, pitch: 3.0, cheekRelief: 0.0, padThick: 0.15, cheekStyle: 'none', forendTip: 'mannlicher_cap', forendDepth: 1.24, wristWidth: 1.1, wristHeight: 1.42, buttHeight: 4.68, cheekBoxiness: 2.4}
      },
      folding_chassis: {
        name: 'Folding Tactical Chassis (CADEX / AI AX)',
        chassisArchitecture: 'billet_chassis',
        chassis: true,
        tag: 'Engineered Folding Billet Chassis',
        desc: 'Octagonal chamfered aluminum forend shroud, machined steel rear folding hinge block, 86° vertical AR grip, twin-post adjustable cheek riser, and integrated rear bag-rider rail.',
        combType: 'benchrest',
        thumbhole: false,
        adjCheekRiser: true,
        foldingHinge: true,
        flatForendRail: true,
        skeletalRear: true,
        params: { dropComb: 0.28, dropHeel: 0.36, castOff: 0.0, forendLength: 13.5, forendWidth: 1.85, gripDepth: 1.95, gripAngle: 86, pitch: 0.5, cheekRelief: 0.0, padThick: 0.85, cheekStyle: 'none', forendTip: 'rounded' }
      },
      carbon_mountain: {
        name: 'Ultralight Carbon Mountain Hunter',
        tag: 'Negative-Comb Recoil-Line Hunter',
        desc: 'Engineered straight negative-comb recoil line (0.30" comb / 0.38" heel) to eliminate muzzle jump, paired with a steep 76° vertical palm-swell grip and slender fluted forend.',
        combType: 'straight',
        thumbhole: false,
        params: { dropComb: 0.28, dropHeel: 0.36, castOff: 0.0, forendLength: 11.2, forendWidth: 1.32, gripDepth: 1.22, gripAngle: 68, pitch: 2.0, cheekRelief: 0.14, padThick: 0.80, cheekStyle: 'shadowline', forendTip: 'rounded', forendDepth: 1.14, buttHeight: 4.62, buttWidth: 1.42, cheekBoxiness: 2.3}
      },
      skeleton_thumbhole: {
        name: 'Skeletonized Adjustable Thumbhole (At-One / GRS)',
        chassisArchitecture: 'adjustable_composite',
        tag: 'Ergonomic Adjustable Thumbhole',
        desc: 'Dual-bridge ergonomic thumbhole cutout combined with a twin-post adjustable cheek riser, push-button LOP spacer stack, and flat-bottomed precision forend.',
        combType: 'straight',
        thumbhole: true,
        adjCheekRiser: true,
        flatForendRail: true,
        skeletalRear: true,
        params: { dropComb: 0.36, dropHeel: 0.65, castOff: 0.0, forendLength: 12.0, forendWidth: 1.72, gripDepth: 1.70, gripAngle: 74, pitch: 2.0, cheekRelief: 0.16, padThick: 0.85, cheekStyle: 'none', forendTip: 'rounded' }
      },
      bullpup_chassis: {
        name: 'Engineered Bullpup Conversion Chassis',
        chassisArchitecture: 'billet_chassis',
        chassis: true,
        tag: 'Compact Rearward-Action Bullpup',
        desc: 'Compact engineered bullpup layout with extended forward trigger-linkage rail, vertical 88° forward tactical grip, high-line cheek pad, and shortened rear buttpad.',
        combType: 'benchrest',
        thumbhole: false,
        bullpupForward: true,
        flatForendRail: true,
        params: { dropComb: 0.25, dropHeel: 0.30, castOff: 0.0, forendLength: 14.5, forendWidth: 1.76, gripDepth: 1.40, gripAngle: 88, pitch: 0.0, cheekRelief: 0.0, padThick: 0.65, cheekStyle: 'none', forendTip: 'rounded' }
      },
      two_piece_lever: {
        name: 'Two-Piece Lever / Shotgun Sporting Stock',
        tag: 'Split Buttstock & Forend',
        desc: 'Classic two-piece architecture separating the pistol-grip buttstock and barrel-mounted forend cleanly around slab-sided lever-action or pump/O&U receivers.',
        combType: 'straight',
        thumbhole: false,
        twoPiece: true,
        params: { dropComb: 0.44, dropHeel: 1.05, castOff: 0.0, wristWidth: 1.06, forendLength: 10.25, forendWidth: 1.28, gripDepth: 0.92, gripAngle: 46, pitch: 3.5, cheekRelief: 0.12, padThick: 0.55, cheekStyle: 'none', forendTip: 'rounded', forendDepth: 1.16, buttHeight: 4.62, cheekBoxiness: 2.2}
      },


  classic_sporter: {
    name: 'Classic Custom Sporter',
        profileFamily: 'classic_sporter',
    tag: 'Flat-Cheek Free-Floated Hunting Sporter',
    desc: 'Slender flat-cheeked receiver section, tapered sporter forend with ebony tip cap, shadowline cheekpiece, and true boolean bedding inlet.',
    chassisArchitecture: 'superellipse_precision',
    cheekBoxiness: 3.4,
    sidewallTarget: 0.24,
    flatForendBelly: false,
    combType: 'straight',
    thumbhole: false,
    defaultSkin: 'turkish_walnut',
    defaultFinish: 'oil',
    params: {
      ...DEFAULT_EXTRA_PARAMS_V78,
      lop: 13.75, dropComb: 0.36, dropHeel: 0.68, castOff: 0.0,
      forendLength: 11.5, forendWidth: 1.36, gripDepth: 0.96, gripAngle: 48,
      pitch: 3.5, cheekRelief: 0.20, padThick: 0.75,
      cheekStyle: 'shadowline', forendTip: 'ebony', forendDepth: 1.18, buttHeight: 4.72, buttWidth: 1.46, wristWidth: 1.08, wristHeight: 1.4, cheekBoxiness: 2.3}
  },

  barracuda_thumbhole: {
    name: 'Laminate Thumbhole Varmint (Barracuda)',
    tag: 'Vented Forend + Finger-Grooved Thumbhole',
    desc: 'True through-cut thumbhole, finger-grooved vertical grip, stepped flat-bottom forend with twin cooling slots, and scalloped rollover cheek.',
    chassisArchitecture: 'thumbhole_extruded',
    ventedForend: true,
    combType: 'monte_carlo',
    thumbhole: true,
    defaultSkin: 'birch_laminate',
    defaultFinish: 'gloss',
    params: {
      ...DEFAULT_EXTRA_PARAMS_V78,
      freeFloat: 0.050, cheekBoxiness: 3.6, forendDepth: 1.38, buttHeight: 4.75,
      lop: 13.75, dropComb: 0.3, dropHeel: 0.66, castOff: 0.0,
      forendLength: 12.25, forendWidth: 1.72, gripDepth: 1.52, gripAngle: 74,
      pitch: 2.0, cheekRelief: 0.26, padThick: 0.70,
      cheekStyle: 'rollover', forendTip: 'rounded'
    }
  },

  walnut_precision_vertical: {
    name: 'Vertical-Grip Walnut Precision',
    tag: 'Slab Receiver Cheeks + Rear Bag Hook',
    desc: 'Crisp slab-sided walnut receiver cheeks, steep vertical checkered grip, flat-bottom rear bag-rider hook, and beveled forend tip.',
    chassisArchitecture: 'superellipse_precision',
    cheekBoxiness: 4.8,
    sidewallTarget: 0.26,
    flatForendBelly: true,
    bagRiderHook: true,
    combType: 'benchrest',
    thumbhole: false,
    defaultSkin: 'american_walnut',
    defaultFinish: 'satin',
    params: {
      ...DEFAULT_EXTRA_PARAMS_V78,
      freeFloat: 0.045, cheekBoxiness: 4.8, sidewallTarget: 0.26, forendDepth: 1.42, toeDrop: -0.35,
      lop: 13.75, dropComb: 0.28, dropHeel: 0.38, castOff: 0.0,
      forendLength: 12.8, forendWidth: 1.78, gripDepth: 1.52, gripAngle: 80,
      pitch: 1.5, cheekRelief: 0.16, padThick: 0.85,
      cheekStyle: 'none', forendTip: 'rounded', buttHeight: 4.75}
  },

  grs_bifrost_composite: {
    name: 'GRS Bifrost Adjustable Composite',
    tag: 'Push-Button Riser + Canted Ergonomic Grip',
    desc: 'Articulated push-button cheek riser on dual guide rods, canted rubberized grip, adjustable recoil pad, and Picatinny forend rail mounts.',
    chassisArchitecture: 'adjustable_composite',
    cheekBoxiness: 3.8,
    sidewallTarget: 0.26,
    flatForendBelly: true,
    bagRiderHook: true,
    adjCheekRiser: true,
    combType: 'benchrest',
    thumbhole: false,
    defaultSkin: 'carbon_twill',
    defaultFinish: 'matte',
    params: {
      ...DEFAULT_EXTRA_PARAMS_V78,
      freeFloat: 0.050, cheekBoxiness: 2.1, sidewallTarget: 0.22, wristWidth: 1.12, palmSwell: 0.0, toeDrop: -0.20,
      lop: 13.85, dropComb: 0.24, dropHeel: 0.34, castOff: 0.0,
      forendLength: 13.0, forendWidth: 1.82, gripDepth: 1.58, gripAngle: 82,
      pitch: 1.0, cheekRelief: 0.10, padThick: 0.90,
      cheekStyle: 'none', forendTip: 'rounded', forendDepth: 1.38, buttHeight: 4.75}
  },

  walnut_rollover_thumbhole: {
    name: 'Bespoke Rollover Walnut Thumbhole',
    tag: 'Sculpted Shadowline Cheek + White-Line Pad',
    desc: 'Hand-carved walnut thumbhole silhouette with raised rollover Monte Carlo cheekpiece, white-line recoil pad spacer, and crisp forend checkering.',
    chassisArchitecture: 'thumbhole_extruded',
    ventedForend: false,
    combType: 'monte_carlo',
    thumbhole: true,
    defaultSkin: 'turkish_walnut',
    defaultFinish: 'oil',
    params: {
      ...DEFAULT_EXTRA_PARAMS_V78,
      cheekBoxiness: 3.2, palmSwell: 0.0, buttHeight: 4.78,
      lop: 13.75, dropComb: 0.34, dropHeel: 0.88, castOff: 0.0,
      forendLength: 11.75, forendWidth: 1.54, gripDepth: 1.48, gripAngle: 74,
      pitch: 2.5, cheekRelief: 0.28, padThick: 0.80,
      cheekStyle: 'rollover', forendTip: 'rounded', forendDepth: 1.32}
  },

  mdt_crbn_carbon: {
    name: 'MDT CRBN Carbon Hybrid',
    tag: 'Ultralight Carbon Weave + Wide Flat Forend',
    desc: 'Sleek carbon-fiber hybrid with flat-sided action bedding block, wide flat forend, steep vertical grip with deep thumb-saddle, and rear bag hook.',
    chassisArchitecture: 'superellipse_precision',
    cheekBoxiness: 4.6,
    sidewallTarget: 0.22,
    flatForendBelly: true,
    bagRiderHook: true,
    adjCheekRiser: true,
    combType: 'benchrest',
    thumbhole: false,
    defaultSkin: 'carbon_twill',
    defaultFinish: 'satin',
    params: {
      ...DEFAULT_EXTRA_PARAMS_V78,
      freeFloat: 0.050, cheekBoxiness: 4.6, sidewallTarget: 0.22, forendDepth: 1.34, toeDrop: -0.40,
      lop: 13.50, dropComb: 0.24, dropHeel: 0.32, castOff: 0.0,
      forendLength: 13.2, forendWidth: 1.88, gripDepth: 1.52, gripAngle: 84,
      pitch: 1.0, cheekRelief: 0.08, padThick: 0.75,
      cheekStyle: 'none', forendTip: 'rounded', buttHeight: 4.72}
  },

  aics_ax_billet: {
    name: 'Modular Billet Chassis (AICS AX / KRG / MPA)',
    tag: 'Billet Action Block + Vented Handguard + Truss',
    desc: 'Multi-part CNC billet action chassis with octagonal vented free-float handguard, dedicated AR pistol grip, and skeletonized truss buttstock.',
    chassisArchitecture: 'billet_chassis',
    chassis: true,
    bullpup: false,
    adjCheekRiser: true,
    combType: 'benchrest',
    thumbhole: false,
    defaultSkin: 'carbon_twill',
    defaultFinish: 'matte',
    params: {
      ...DEFAULT_EXTRA_PARAMS_V78,
      freeFloat: 0.060, cheekBoxiness: 5.2, sidewallTarget: 0.28,
      lop: 13.75, dropComb: 0.22, dropHeel: 0.28, castOff: 0.0,
      forendLength: 13.5, forendWidth: 1.90, gripDepth: 1.85, gripAngle: 82,
      pitch: 0.5, cheekRelief: 0.0, padThick: 0.85,
      cheekStyle: 'none', forendTip: 'rounded'
    }
  },

  desert_tech_bullpup: {
    name: 'Tactical Bullpup Chassis (SRS-A1)',
    tag: 'Compact Rear-Action Bullpup Architecture',
    desc: 'Compact bullpup billet chassis placing the action behind the vertical grip with a full-length octagonal vented handguard.',
    chassisArchitecture: 'billet_chassis',
    chassis: true,
    bullpup: true,
    bullpupForward: true,
    combType: 'straight',
    thumbhole: false,
    defaultSkin: 'carbon_twill',
    defaultFinish: 'matte',
    params: {
      ...DEFAULT_EXTRA_PARAMS_V78,
      freeFloat: 0.060, cheekBoxiness: 5.0, sidewallTarget: 0.28,
      lop: 13.25, dropComb: 0.18, dropHeel: 0.22, castOff: 0.0,
      forendLength: 14.0, forendWidth: 1.85, gripDepth: 1.80, gripAngle: 84,
      pitch: 0.5, cheekRelief: 0.0, padThick: 0.75,
      cheekStyle: 'none', forendTip: 'rounded'
    }
  },

  mdt_hnt26: {
    name: 'MDT HNT26 Carbon Hunting Chassis',
    tag: 'Ultralight Carbon + Magnesium Folding',
    desc: 'Backcountry folding carbon-fiber and magnesium hunting chassis with V-block bedding, slim forend, and adjustable comb/LOP.',
    chassisArchitecture: 'billet_chassis',
    chassis: true,
    bullpup: false,
    adjCheekRiser: true,
    combType: 'straight',
    thumbhole: false,
    defaultSkin: 'carbon_twill',
    defaultFinish: 'matte',
    chassisSpecs: { material: 'Carbon Fiber + Magnesium', weightLb: 1.9, bedding: 'V-Block', magSystem: 'AICS', maxBarrelOD: 1.25, forendLengthIn: 10.5, lopRangeIn: '12.5-14.5', folding: true, railInterface: 'M-LOK / ARCA Option' },
    params: { ...DEFAULT_EXTRA_PARAMS_V78, photoBlend: 0, freeFloat: 0.060, cheekBoxiness: 4.4, sidewallTarget: 0.24, lop: 13.5, dropComb: 0.22, dropHeel: 0.28, castOff: 0.0, forendLength: 11.5, forendWidth: 1.65, gripDepth: 1.65, gripAngle: 80, pitch: 0.5, cheekRelief: 0.0, padThick: 0.75, cheekStyle: 'none', forendTip: 'rounded' }
  },

  mdt_acc_elite: {
    name: 'MDT ACC Elite PRS Competition Chassis',
    tag: '6.1 lb Billet + Full ARCA + Weight-Tunable',
    desc: 'Heavy 6061-T6 billet PRS competition chassis with SRS-X Elite skeleton buttstock, vertical grip with connector bar, and long flat ARCA forend.',
    chassisArchitecture: 'billet_chassis',
    chassis: true,
    bullpup: false,
    adjCheekRiser: true,
    flatForendBelly: true,
    bagRiderHook: true,
    combType: 'benchrest',
    thumbhole: false,
    defaultSkin: 'carbon_twill',
    defaultFinish: 'matte',
    chassisSpecs: { material: '6061-T6 Billet Aluminum', weightLb: 6.1, bedding: 'V-Block', magSystem: 'AICS', maxBarrelOD: 1.35, forendLengthIn: 17.0, lopRangeIn: '12.25-14.75', folding: false, railInterface: 'Full-Length ARCA + M-LOK Weights' },
    params: { ...DEFAULT_EXTRA_PARAMS_V78, photoBlend: 0, freeFloat: 0.065, cheekBoxiness: 5.4, sidewallTarget: 0.30, lop: 13.75, dropComb: 0.18, dropHeel: 0.22, castOff: 0.0, forendLength: 16.5, forendWidth: 2.05, gripDepth: 1.90, gripAngle: 85, pitch: 0.4, cheekRelief: 0.0, padThick: 0.85, cheekStyle: 'none', forendTip: 'rounded' }
  },

  mdt_xrs: {
    name: 'MDT XRS Hybrid Crossover Chassis',
    tag: '6061 Aluminum Spine + Polymer Stock Panels',
    desc: 'Traditional stock ergonomics over a full-length 6061 aluminum V-block core with 12.5" M-LOK forend, AICS mags, and swappable angled/vertical grips.',
    chassisArchitecture: 'superellipse_precision',
    chassis: true,
    bullpup: false,
    adjCheekRiser: true,
    flatForendBelly: true,
    combType: 'benchrest',
    thumbhole: false,
    defaultSkin: 'carbon_twill',
    defaultFinish: 'matte',
    chassisSpecs: { material: '6061 Aluminum Core + Polymer Panels', weightLb: 3.9, bedding: 'V-Block', magSystem: 'AICS', maxBarrelOD: 1.25, forendLengthIn: 12.5, lopRangeIn: '13.0-15.0', folding: false, railInterface: 'M-LOK (Optional Enclosed ARCA)' },
    params: { ...DEFAULT_EXTRA_PARAMS_V78, photoBlend: 0, freeFloat: 0.060, cheekBoxiness: 3.6, sidewallTarget: 0.28, lop: 13.75, dropComb: 0.24, dropHeel: 0.30, castOff: 0.0, forendLength: 12.5, forendWidth: 1.95, gripDepth: 1.72, gripAngle: 78, pitch: 0.8, cheekRelief: 0.15, padThick: 0.85, cheekStyle: 'none', forendTip: 'rounded' }
  },

  krg_whiskey3: {
    name: 'KRG Whiskey-3 Pro Tactical Chassis',
    tag: 'Monolithic ARCA Forend + Folding Backbone',
    desc: 'Precision aluminum bedding backbone with 13.25" monolithic ARCA/M-LOK forend, tool-less multi-axis cheekpiece, and folding stock option.',
    chassisArchitecture: 'billet_chassis',
    chassis: true,
    bullpup: false,
    adjCheekRiser: true,
    flatForendBelly: true,
    bagRiderHook: true,
    combType: 'benchrest',
    thumbhole: false,
    defaultSkin: 'carbon_twill',
    defaultFinish: 'matte',
    chassisSpecs: { material: 'Monolithic Aluminum + Polymer Panels', weightLb: 4.3, bedding: 'Aluminum Backbone', magSystem: 'AICS', maxBarrelOD: 1.25, forendLengthIn: 13.25, lopRangeIn: '12.8-14.6', folding: true, railInterface: 'Integrated ARCA + 3/6/9 M-LOK' },
    params: { ...DEFAULT_EXTRA_PARAMS_V78, photoBlend: 0, freeFloat: 0.060, cheekBoxiness: 5.0, sidewallTarget: 0.28, lop: 13.75, dropComb: 0.20, dropHeel: 0.26, castOff: 0.0, forendLength: 13.25, forendWidth: 1.92, gripDepth: 1.85, gripAngle: 82, pitch: 0.5, cheekRelief: 0.0, padThick: 0.85, cheekStyle: 'none', forendTip: 'rounded' }
  },

  cadex_dual_strike: {
    name: 'Cadex Dual Strike ELR Sniper Chassis',
    tag: 'Heavy Billet + 20 MOA Dual Rail + Reverse Fold',
    desc: 'Heavy-duty 6061-T6 billet reverse-folding chassis with enclosed 20 MOA dual top rail, 1.80" max barrel tube, and tool-free skeleton stock.',
    chassisArchitecture: 'billet_chassis',
    chassis: true,
    bullpup: false,
    adjCheekRiser: true,
    flatForendBelly: true,
    bagRiderHook: true,
    combType: 'benchrest',
    thumbhole: false,
    defaultSkin: 'carbon_twill',
    defaultFinish: 'matte',
    chassisSpecs: { material: '6061-T6 Billet Aluminum', weightLb: 6.4, bedding: 'Detachable Base Billet', magSystem: 'AICS / CIP / .50', maxBarrelOD: 1.80, forendLengthIn: 15.5, lopRangeIn: '12.95-14.57', folding: true, railInterface: '20 MOA Full-Length Dual Top Rail + Tube' },
    params: { ...DEFAULT_EXTRA_PARAMS_V78, photoBlend: 0, freeFloat: 0.080, cheekBoxiness: 5.6, sidewallTarget: 0.34, lop: 13.75, dropComb: 0.18, dropHeel: 0.22, castOff: 0.0, forendLength: 15.5, forendWidth: 2.15, gripDepth: 1.92, gripAngle: 84, pitch: 0.4, cheekRelief: 0.0, padThick: 0.95, cheekStyle: 'none', forendTip: 'rounded' }
  },

  xlr_element4: {
    name: 'XLR Element 4.0 Modular / Magnesium Chassis',
    tag: '22-28 oz Block + Machined RRS ARCA + Carbon Stock',
    desc: 'Minimalist billet or magnesium center block with machined RRS 1.5" ARCA dovetail, built-in bubble level, and AR-pattern carbon buttstock/grip.',
    chassisArchitecture: 'billet_chassis',
    chassis: true,
    bullpup: false,
    adjCheekRiser: true,
    flatForendBelly: true,
    combType: 'straight',
    thumbhole: false,
    defaultSkin: 'carbon_twill',
    defaultFinish: 'matte',
    chassisSpecs: { material: '6061-T6 Aluminum or Magnesium', weightLb: 2.4, bedding: 'Multi-Point Radial Cut', magSystem: 'AICS', maxBarrelOD: 1.25, forendLengthIn: 12.0, lopRangeIn: '12.5-14.5', folding: true, railInterface: 'Machined RRS 1.5" ARCA + Bubble Level' },
    params: { ...DEFAULT_EXTRA_PARAMS_V78, photoBlend: 0, freeFloat: 0.060, cheekBoxiness: 4.8, sidewallTarget: 0.26, lop: 13.5, dropComb: 0.20, dropHeel: 0.24, castOff: 0.0, forendLength: 12.25, forendWidth: 1.78, gripDepth: 1.78, gripAngle: 82, pitch: 0.5, cheekRelief: 0.0, padThick: 0.75, cheekStyle: 'none', forendTip: 'rounded' }
  },

  // --- 5 NEW v78 STOCK PROFILES ---
  safari_express: {
    name: 'Heavy Magnum Safari Express',
    tag: 'Straight Recoil-Taming Comb + Heavy Sidewalls',
    desc: 'Classic dangerous-game safari architecture with generous 0.34" receiver sidewalls, straight comb for straight-back recoil, and deep 1.0" recoil pad.',
    chassisArchitecture: 'superellipse_precision',
    cheekBoxiness: 2.8,
    sidewallTarget: 0.34,
    flatForendBelly: false,
    combType: 'straight',
    thumbhole: false,
    defaultSkin: 'turkish_walnut',
    defaultFinish: 'oil',
    params: {
      ...DEFAULT_EXTRA_PARAMS_V78,
      freeFloat: 0.045, cheekBoxiness: 2.5, sidewallTarget: 0.34, forendDepth: 1.42, wristPinch: 0.06, buttHeight: 4.95,
      lop: 14.00, dropComb: 0.34, dropHeel: 0.58, castOff: 0.0,
      forendLength: 11.75, forendWidth: 1.56, gripDepth: 1.12, gripAngle: 48,
      pitch: 2.5, cheekRelief: 0.22, padThick: 1.00,
      cheekStyle: 'shadowline', forendTip: 'ebony', buttWidth: 1.56}
  },

  fclass_open_benchrest: {
    name: 'F-Class Open 3" Flat Forend',
    tag: '3.0" Tracking Forend + Zero-Drop Bag Toe',
    desc: 'Competition F-Class / Benchrest geometry with an ultra-flat 2.40"+ tracking belly, slab receiver cheeks, and zero-slope rear bag-rider toe line.',
    chassisArchitecture: 'superellipse_precision',
    cheekBoxiness: 5.4,
    sidewallTarget: 0.32,
    flatForendBelly: true,
    bagRiderHook: true,
    combType: 'benchrest',
    thumbhole: false,
    defaultSkin: 'birch_laminate',
    defaultFinish: 'gloss',
    params: {
      ...DEFAULT_EXTRA_PARAMS_V78,
      freeFloat: 0.060, cheekBoxiness: 5.4, sidewallTarget: 0.32, forendDepth: 1.28, toeDrop: -0.50, buttHeight: 4.6,
      lop: 13.75, dropComb: 0.22, dropHeel: 0.24, castOff: 0.0,
      forendLength: 14.0, forendWidth: 2.35, gripDepth: 1.55, gripAngle: 80,
      pitch: 0.5, cheekRelief: 0.0, padThick: 0.55,
      cheekStyle: 'none', forendTip: 'rounded'
    }
  },

  featherweight_mountain: {
    name: 'Ultralight Mountain Hunter',
    tag: 'Trim 1.28" Forend + Slim Wrist + Negative Comb',
    desc: 'Backcountry sheep-rifle profile with minimalist 0.20" sidewalls, slender 1.28" tapered forend, pinched wrist, and recoil-mitigating negative comb.',
    chassisArchitecture: 'superellipse_precision',
    cheekBoxiness: 2.4,
    sidewallTarget: 0.20,
    flatForendBelly: false,
    combType: 'straight',
    thumbhole: false,
    defaultSkin: 'carbon_twill',
    defaultFinish: 'matte',
    params: {
      ...DEFAULT_EXTRA_PARAMS_V78,
      freeFloat: 0.050, cheekBoxiness: 2.1, sidewallTarget: 0.20, forendDepth: 1.1, wristPinch: 0.22, buttHeight: 4.55,
      lop: 13.50, dropComb: 0.38, dropHeel: 0.42, castOff: 0.0,
      forendLength: 10.75, forendWidth: 1.24, gripDepth: 0.94, gripAngle: 52,
      pitch: 2.0, cheekRelief: 0.12, padThick: 0.85,
      cheekStyle: 'none', forendTip: 'rounded', buttWidth: 1.38, wristWidth: 1.02}
  },

  boyds_at_one_tactical: {
    name: 'Adjustable Laminate Crossover (At-One)',
    tag: 'Laminate Core + Dual-Post Cheek Riser',
    desc: 'Laminated hybrid sporter/tactical silhouette with slab cheeks, vertical checkered grip, and push-button dual-post cheek riser hardware.',
    chassisArchitecture: 'adjustable_composite',
    cheekBoxiness: 4.2,
    sidewallTarget: 0.26,
    flatForendBelly: true,
    adjCheekRiser: true,
    combType: 'benchrest',
    thumbhole: false,
    defaultSkin: 'birch_laminate',
    defaultFinish: 'satin',
    params: {
      ...DEFAULT_EXTRA_PARAMS_V78,
      freeFloat: 0.045, cheekBoxiness: 4.2, sidewallTarget: 0.26, forendDepth: 1.36, palmSwell: 0.0,
      lop: 13.75, dropComb: 0.26, dropHeel: 0.38, castOff: 0.0,
      forendLength: 12.5, forendWidth: 1.72, gripDepth: 1.5, gripAngle: 76,
      pitch: 1.5, cheekRelief: 0.12, padThick: 0.80,
      cheekStyle: 'none', forendTip: 'rounded', buttHeight: 4.75}
  },

  sporter_schnabel_euro: {
    name: 'European Classic Schnabel Sporter',
    tag: 'Trim Wrist + Bavarian Cheek + Schnabel Forend',
    desc: 'Alpine stalking rifle profile with a pinched classic wrist, pronounced Bavarian double-rabbet cheekpiece, and curved Schnabel forend tip.',
    chassisArchitecture: 'superellipse_precision',
    cheekBoxiness: 2.6,
    sidewallTarget: 0.22,
    flatForendBelly: false,
    combType: 'hogback',
    thumbhole: false,
    defaultSkin: 'curly_maple',
    defaultFinish: 'oil',
    params: {
      ...DEFAULT_EXTRA_PARAMS_V78,
      freeFloat: 0.040, cheekBoxiness: 2.2, sidewallTarget: 0.22, forendDepth: 1.16, wristPinch: 0.20, buttHeight: 4.65,
      lop: 13.625, dropComb: 0.38, dropHeel: 1.32, castOff: 0.0,
      forendLength: 11.0, forendWidth: 1.3, gripDepth: 1.02, gripAngle: 48,
      pitch: 4.0, cheekRelief: 0.28, padThick: 0.40,
      cheekStyle: 'bavarian', forendTip: 'schnabel', wristWidth: 1.04, wristHeight: 1.38}
  }
    };

    const SKIN_CATALOG = {
      turkish_walnut: { name: 'Exhibition Turkish Walnut', type: 'img', imgId: 'tex-turkish-walnut', baseColor: '#7a4b2a', swatchBg: null },
      american_walnut: { name: 'American Black Walnut', type: 'img', imgId: 'tex-american-walnut', baseColor: '#5c3b24', swatchBg: null },
      curly_maple: { name: 'AAA Curly Tiger Maple', type: 'img', imgId: 'tex-curly-maple', baseColor: '#b57b34', swatchBg: null },
      birch_laminate: { name: 'Pepper Birch Laminate', type: 'proc', baseColor: '#4c4f54' },
      carbon_twill: { name: 'Matte Carbon Composite', type: 'proc', baseColor: '#22262d' }
    };

    const SLIDER_DEFS = [
      { key: 'lop', label: 'Length of Pull (LOP)', min: 12.5, max: 15.25, step: 0.125, unit: 'in' },
      { key: 'dropComb', label: 'Drop at Comb', min: 0.25, max: 1.40, step: 0.05, unit: 'in' },
      { key: 'dropHeel', label: 'Drop at Heel', min: 0.35, max: 2.25, step: 0.05, unit: 'in' },
      { key: 'castOff', label: 'Cast-Off (+RH / -LH)', min: -0.25, max: 0.375, step: 0.025, unit: 'in' },
      { key: 'forendLength', label: 'Forend Length (+X)', min: 8.5, max: 21.5, step: 0.25, unit: 'in' },
      { key: 'forendWidth', label: 'Forend Width (Z)', min: 1.15, max: 2.40, step: 0.05, unit: 'in' },
      { key: 'gripDepth', label: 'Pistol Grip Depth', min: 0.0, max: 1.80, step: 0.05, unit: 'in' },
      { key: 'gripAngle', label: 'Pistol Grip Angle (Rake)', min: 38, max: 76, step: 2, unit: 'deg' },
      { key: 'pitch', label: 'Buttplate Pitch', min: 0, max: 7, step: 0.5, unit: 'deg' },
      { key: 'cheekRelief', label: 'Cheekpiece Relief', min: 0.0, max: 0.35, step: 0.02, unit: 'in' },
      { key: 'padThick', label: 'Recoil Pad Thickness', min: 0.0, max: 1.0, step: 0.05, unit: 'in' }
    ];


Object.values(STOCK_PRESETS).forEach(s => { if (s && s.params) s.params = { ...DEFAULT_EXTRA_PARAMS_V78, ...s.params, castOff: 0.0, palmSwell: 0.0, photoBlend: 0 }; });
export { RIFLE_PROFILES, SCHEMATICS_CATALOG, CAD_3D_PRINT_SOURCES, STOCK_PRESETS, SKIN_CATALOG, SLIDER_DEFS, EXTRA_SLIDER_DEFS_V78, DEFAULT_EXTRA_PARAMS_V78 };
