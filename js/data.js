// Hardware components dataset across Easy, Medium, and Hard modes

export const MODE_META = {
  easy: {
    id: 'easy',
    label: 'Easy Mode',
    shortLabel: 'EASY',
    subtitle: 'Core & Peripherals',
  },
  medium: {
    id: 'medium',
    label: 'Medium Mode',
    shortLabel: 'MEDIUM',
    subtitle: 'System Architecture',
  },
  hard: {
    id: 'hard',
    label: 'Hard Mode',
    shortLabel: 'HARD',
    subtitle: 'Board Micro-Details',
  },
};

export const COMPONENTS = [
  // ==================== EASY MODE ====================
  {
    id: 'ram',
    name: 'RAM',
    fullName: 'RAM (Random Access Memory)',
    difficulty: 'easy',
    modelPath: 'assets/models/ram.glb',
    defaultAngle: 'iso',
    explanation:
      'RAM is high-speed volatile system memory that stores active applications, OS data, and instructions so the CPU can access them nearly instantaneously compared to an SSD or HDD.',
    clue: 'Notice the long slender stick form factor, dual heatspreaders with top RGB light bar, and the off-center alignment notch along the gold edge-connector pins.',
    distractors: ['SSD', 'PCIe Slot', 'CPU'],
  },
  {
    id: 'cpu',
    name: 'CPU',
    fullName: 'CPU (Central Processing Unit)',
    difficulty: 'easy',
    modelPath: 'assets/models/cpu.glb',
    defaultAngle: 'iso',
    explanation:
      'The CPU is the primary processor ("brain") of the computer that fetches, decodes, and executes arithmetic, logic, and control instructions across multiple cores.',
    clue: 'Look for the square fiberglass substrate topped with a stepped metallic Integrated Heat Spreader (IHS)—and rotate underneath to inspect the gold LGA contact pad array!',
    distractors: ['Motherboard', 'VRM', 'GPU'],
  },
  {
    id: 'mouse',
    name: 'Mouse',
    fullName: 'Computer Mouse',
    difficulty: 'easy',
    modelPath: 'assets/models/mouse.glb',
    defaultAngle: 'iso',
    explanation:
      'A computer mouse is a handheld pointing input device that translates 2D physical motion via an optical/laser sensor into cursor movement and click actions on screen.',
    clue: 'Spot the sculpted ergonomic palm arch, split left/right click paddles, textured scroll wheel, side thumb buttons, and underside PTFE glide skates.',
    distractors: ['Keyboard', 'Monitor', 'Power Supply'],
  },
  {
    id: 'keyboard',
    name: 'Keyboard',
    fullName: 'Mechanical Keyboard',
    difficulty: 'easy',
    modelPath: 'assets/models/keyboard.glb',
    defaultAngle: 'iso',
    explanation:
      'A keyboard is the primary alphanumeric and command input device, using individual mechanical or membrane switches beneath sculpted keycaps arranged in staggered rows.',
    clue: 'Inspect the angled aluminum chassis, staggered rows of raised 3D keycaps with backlit underglow, and the wide bottom spacebar.',
    distractors: ['Motherboard', 'Mouse', 'Monitor'],
  },
  {
    id: 'monitor',
    name: 'Monitor',
    fullName: 'Computer Monitor',
    difficulty: 'easy',
    modelPath: 'assets/models/monitor.glb',
    defaultAngle: 'iso',
    explanation:
      'A monitor is an output display device that converts video signals from the GPU (via DisplayPort or HDMI) into crisp high-refresh-rate visuals on an LCD or OLED panel.',
    clue: 'Observe the ultra-thin 16:9 widescreen display bezel, active telemetry UI panel, rear VESA housing ring, and angled V-shaped desk stand.',
    distractors: ['Keyboard', 'GPU', 'Power Supply'],
  },

  // ==================== MEDIUM MODE ====================
  {
    id: 'gpu',
    name: 'GPU',
    fullName: 'GPU (Graphics Processing Unit)',
    difficulty: 'medium',
    modelPath: 'assets/models/gpu.glb',
    defaultAngle: 'iso',
    explanation:
      'A dedicated graphics card houses thousands of parallel processing cores optimized for 3D rendering, shaders, video encoding, and AI compute workloads.',
    clue: 'Look for the triple axial cooling fans, dense aluminum heatsink fin stack with copper heatpipes, rear display I/O bracket, and bottom PCIe x16 gold edge connector.',
    distractors: ['Power Supply', 'Motherboard', 'HDD'],
  },
  {
    id: 'motherboard',
    name: 'Motherboard',
    fullName: 'Motherboard',
    difficulty: 'medium',
    modelPath: 'assets/models/motherboard.glb',
    defaultAngle: 'iso',
    explanation:
      'The motherboard is the main printed circuit board (PCB) backbone that interconnects the CPU, RAM, storage drives, GPU, and peripherals while distributing regulated power.',
    clue: 'Identify the central CPU socket with retention lever, four vertical RAM slots, armored PCIe expansion slots, sculpted VRM heatsinks, and CMOS coin battery.',
    distractors: ['GPU', 'VRM', 'Power Supply'],
  },
  {
    id: 'ssd',
    name: 'SSD',
    fullName: 'SSD (Solid State Drive)',
    difficulty: 'medium',
    modelPath: 'assets/models/ssd.glb',
    defaultAngle: 'iso',
    explanation:
      'An M.2 NVMe SSD stores operating systems, games, and files permanently on non-volatile NAND flash memory chips with ultra-low latency and zero moving parts.',
    clue: 'Look for the compact gumstick PCB packed with black NAND flash packages, a metallic controller IC, gold M-key edge pins on one end, and a semi-circular screw notch on the other.',
    distractors: ['RAM', 'HDD', 'M.2 Slot'],
  },
  {
    id: 'hdd',
    name: 'HDD',
    fullName: 'HDD (Hard Disk Drive)',
    difficulty: 'medium',
    modelPath: 'assets/models/hdd.glb',
    defaultAngle: 'iso',
    explanation:
      'A mechanical Hard Disk Drive stores data magnetically on high-speed spinning metal platters read by a pivoting actuator arm, offering large capacity at low cost per gigabyte.',
    clue: 'Notice the die-cast aluminum enclosure showcasing the mirror-finish circular magnetic platter, central spindle hub, pivoting actuator arm, and copper voice-coil motor.',
    distractors: ['SSD', 'Power Supply', 'GPU'],
  },
  {
    id: 'psu',
    name: 'Power Supply',
    fullName: 'Power Supply Unit (PSU)',
    difficulty: 'medium',
    modelPath: 'assets/models/psu.glb',
    defaultAngle: 'iso',
    explanation:
      'The PSU converts high-voltage AC wall power into tightly regulated +12V, +5V, and +3.3V DC power rails delivered safely to internal PC components.',
    clue: 'Rotate to see the circular top cooling fan grille, rear 3-prong AC inlet with rocker power switch, side voltage rail chart, and front modular cable sockets.',
    distractors: ['HDD', 'GPU', 'Motherboard'],
  },

  // ==================== HARD MODE ====================
  {
    id: 'pcie_slot',
    name: 'PCIe Slot',
    fullName: 'PCIe x16 Expansion Slot',
    difficulty: 'hard',
    modelPath: 'assets/models/pcie_slot.glb',
    defaultAngle: 'iso',
    explanation:
      'The PCI Express (PCIe) x16 slot provides a high-bandwidth serial bus interface on the motherboard—primarily used to connect discrete graphics cards and high-speed expansion cards.',
    clue: 'Look closely at the long stainless-steel-armored channel, the off-center dividing key bridge inside the pin trench, and the hinged retention latch at the tail end.',
    distractors: ['M.2 Slot', 'SATA Connector', 'RAM'],
  },
  {
    id: 'cmos_battery',
    name: 'CMOS Battery',
    fullName: 'CMOS Battery (CR2032)',
    difficulty: 'hard',
    modelPath: 'assets/models/cmos_battery.glb',
    defaultAngle: 'iso',
    explanation:
      'This 3V lithium coin-cell battery powers the motherboard’s Real-Time Clock (RTC) and CMOS memory chip so BIOS/UEFI settings and system time persist when the PC is unplugged.',
    clue: 'Spot the circular metallic coin cell seated inside a black retention socket with a spring-steel clip, paired nearby with a cylindrical RTC crystal oscillator and reset jumper.',
    distractors: ['VRM', 'M.2 Slot', 'CPU'],
  },
  {
    id: 'vrm',
    name: 'VRM',
    fullName: 'VRM (Voltage Regulator Module)',
    difficulty: 'hard',
    modelPath: 'assets/models/vrm.glb',
    defaultAngle: 'iso',
    explanation:
      'The VRM steps down the +12V power from the PSU to the ultra-clean, precise ~1.0–1.4V DC required by the CPU, using MOSFET power stages, ferrite chokes, and solid capacitors.',
    clue: 'Inspect the multi-phase lineup of cubic dark ferrite chokes, flat black MOSFET chips, cylindrical solid-state capacitors, and the partial finned aluminum heatsink.',
    distractors: ['CMOS Battery', 'PCIe Slot', 'Power Supply'],
  },
  {
    id: 'sata_connector',
    name: 'SATA Connector',
    fullName: 'SATA III Data Connector',
    difficulty: 'hard',
    modelPath: 'assets/models/sata_connector.glb',
    defaultAngle: 'iso',
    explanation:
      'Serial ATA (SATA) motherboard headers connect 2.5" SSDs, 3.5" HDDs, and optical drives to the chipset controller over a 6 Gbps data cable.',
    clue: 'Zoom into the front opening of the twin dark housings to see the unmistakable L-shaped plastic key tongue carrying 7 flat gold contact pins.',
    distractors: ['M.2 Slot', 'PCIe Slot', 'SSD'],
  },
  {
    id: 'm2_slot',
    name: 'M.2 Slot',
    fullName: 'M.2 (NGFF) Motherboard Socket',
    difficulty: 'hard',
    modelPath: 'assets/models/m2_slot.glb',
    defaultAngle: 'iso',
    explanation:
      'The M.2 slot is a compact surface-mount motherboard connector that supports high-speed NVMe SSDs (over PCIe lanes) or Wi-Fi cards without needing separate data or power cables.',
    clue: 'Notice the low-profile horizontal socket mouth with an M-key divider at one end, and the PCB length zones leading to a hexagonal brass standoff and retaining screw.',
    distractors: ['PCIe Slot', 'SATA Connector', 'SSD'],
  },
];

export function getComponentsByDifficulty(difficulty) {
  return COMPONENTS.filter((c) => c.difficulty === difficulty);
}

export function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildOptionsForComponent(target) {
  // Prefer plausible distractors from the component's curated list, filling up to 4
  const pool = [...target.distractors];
  const allNames = COMPONENTS.map((c) => c.name).filter((n) => n !== target.name);
  for (const candidate of shuffleArray(allNames)) {
    if (pool.length >= 3) break;
    if (!pool.includes(candidate)) pool.push(candidate);
  }
  return shuffleArray([target.name, ...pool.slice(0, 3)]);
}
