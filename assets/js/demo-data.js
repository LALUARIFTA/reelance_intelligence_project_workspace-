const AVATARS = {
  user: './assets/images/avatars/user.jpg',
  randy: './assets/images/avatars/randy.jpg',
  giana: './assets/images/avatars/giana.jpg',
  kevin: './assets/images/avatars/kevin.jpg',
  elena: './assets/images/avatars/elena.jpg',
};

function getDefaultState() {
  return {
    activeView: 'home',
    incomePeriod: 'week',
    selectedDayIndex: 2, // Tuesday ($2,567) highlighted by default matching screenshot
    incomeDayFilter: null,
    proposalDate: 'apr11',
    expandedProjectId: 'proj-1',
    currency: 'USD',
    rowsPerPage: 5,
    proPlan: false,
    incomeSeries: {
      week: {
        labels: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
        fullLabels: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
        values: [1420, 2110, 2567, 1980, 2290, 1760, 1450],
        growthPct: 20,
        caption: "This week's income is higher than last week's"
      },
      month: {
        labels: ['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7'],
        fullLabels: ['Week 1', 'Week 2', 'Week 3', 'Week 4', 'Week 5', 'Week 6', 'Week 7'],
        values: [4850, 6120, 7490, 6840, 8120, 7200, 6950],
        growthPct: 28,
        caption: "This month's income is higher than last month's"
      },
      year: {
        labels: ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6', 'Q7'],
        fullLabels: ['Jan-Feb', 'Mar-Apr', 'May-Jun', 'Jul-Aug', 'Sep-Oct', 'Nov', 'Dec'],
        values: [14200, 18900, 24500, 21300, 26800, 23100, 28400],
        growthPct: 34,
        caption: "This year's income is higher than last year's"
      }
    },
    proposalsByDate: {
      apr11: { sent: 64, interviews: 12, hires: 10 },
      mar28: { sent: 52, interviews: 15, hires: 8 },
      mar14: { sent: 48, interviews: 10, hires: 7 }
    },
    projects: [
      {
        id: 'proj-1',
        title: 'Web Development Project',
        client: 'Nordic Cloud GmbH',
        rate: 10,
        hours: 128,
        total: 1280,
        status: 'Paid',
        tags: ['Remote', 'Part-time'],
        description: 'This project involves implementing both frontend and backend functionalities, as well as integrating with third-party APIs.',
        location: 'Germany',
        timeAgo: '2h ago',
        dayIdx: 2,
        iconBg: 'bg-brand-600 text-white',
        iconName: 'layers'
      },
      {
        id: 'proj-2',
        title: 'Copyright Project',
        client: 'Veritas Legal Media',
        rate: 10,
        hours: 64,
        total: 640,
        status: 'Not Paid',
        tags: ['Remote', 'Contract'],
        description: 'Drafting intellectual property guidelines, licensing copy, and interactive compliance documentation for digital assets.',
        location: 'Netherlands',
        timeAgo: '5h ago',
        dayIdx: 1,
        iconBg: 'bg-slate-200/90 text-slate-800',
        iconName: 'shield-check'
      },
      {
        id: 'proj-3',
        title: 'Web Design Project',
        client: 'Lumina Studio UK',
        rate: 10,
        hours: 96,
        total: 960,
        status: 'Paid',
        tags: ['Remote', 'Full-time'],
        description: 'End-to-end responsive design system, component tokens, and interactive Figma-to-code handoff for SaaS launch.',
        location: 'United Kingdom',
        timeAgo: '1d ago',
        dayIdx: 2,
        iconBg: 'bg-indigo-100 text-brand-700',
        iconName: 'palette'
      },
      {
        id: 'proj-4',
        title: 'Mobile Fintech Audit',
        client: 'Kora Pay AG',
        rate: 45,
        hours: 32,
        total: 1440,
        status: 'Paid',
        tags: ['Remote', 'Advisory'],
        description: 'UX accessibility audit and checkout latency optimization across iOS and Android payment flows.',
        location: 'Switzerland',
        timeAgo: '2d ago',
        dayIdx: 4,
        iconBg: 'bg-amber-100 text-amber-700',
        iconName: 'smartphone'
      },
      {
        id: 'proj-5',
        title: 'Analytics Dashboard Build',
        client: 'Veloce Telemetry',
        rate: 38,
        hours: 40,
        total: 1520,
        status: 'In Review',
        tags: ['Hybrid', 'Part-time'],
        description: 'Real-time operational telemetry dashboard with interactive Chart.js views and automated CSV reporting.',
        location: 'Singapore',
        timeAgo: '3d ago',
        dayIdx: 3,
        iconBg: 'bg-emerald-100 text-emerald-700',
        iconName: 'bar-chart-3'
      },
      {
        id: 'proj-6',
        title: 'Brand Identity Refresh',
        client: 'Solstice Roasters',
        rate: 32,
        hours: 25,
        total: 800,
        status: 'Not Paid',
        tags: ['Remote', 'Fixed'],
        description: 'Modern visual identity kit, typography hierarchy, and digital storefront guidelines.',
        location: 'Canada',
        timeAgo: '4d ago',
        dayIdx: 5,
        iconBg: 'bg-rose-100 text-rose-700',
        iconName: 'sparkles'
      }
    ],
    contacts: [
      {
        id: 'cnt-1',
        name: 'Randy Gouse',
        role: 'Cybersecurity specialist',
        level: 'Senior',
        rate: 85,
        location: 'Berlin, Germany',
        avatar: AVATARS.randy,
        connected: false,
        bio: 'Cloud penetration testing, SOC2 readiness, and zero-trust API architecture for SaaS teams.'
      },
      {
        id: 'cnt-2',
        name: 'Giana Schleifer',
        role: 'UX/UI Designer',
        level: 'Middle',
        rate: 62,
        location: 'Amsterdam, NL',
        avatar: AVATARS.giana,
        connected: false,
        bio: 'Design systems, high-conversion SaaS dashboards, and interactive prototyping specialist.'
      },
      {
        id: 'cnt-3',
        name: 'Kevin Park',
        role: 'Full-Stack Architect',
        level: 'Lead',
        rate: 95,
        location: 'Seoul, KR',
        avatar: AVATARS.kevin,
        connected: true,
        bio: 'Distributed TypeScript/Go microservices and real-time collaborative frontend engineering.'
      },
      {
        id: 'cnt-4',
        name: 'Clara Lindqvist',
        role: 'Product Strategist',
        level: 'Senior',
        rate: 78,
        location: 'Stockholm, SE',
        avatar: AVATARS.elena,
        connected: true,
        bio: 'B2B growth roadmaps, user research synthesis, and enterprise onboarding design.'
      }
    ],
    transactions: [
      { id: 'tx-1', title: 'Web Development Project — Milestone 2', client: 'Nordic Cloud GmbH', date: '2026-12-22', type: 'Income', amount: 1280, status: 'Completed' },
      { id: 'tx-2', title: 'Web Design Project — Final Settlement', client: 'Lumina Studio UK', date: '2026-12-20', type: 'Income', amount: 960, status: 'Completed' },
      { id: 'tx-3', title: 'Bank Payout — Wise Business', client: 'HEROES Treasury', date: '2026-12-18', type: 'Payout', amount: 850, status: 'Completed' },
      { id: 'tx-4', title: 'Mobile Fintech Audit — Sprint 1', client: 'Kora Pay AG', date: '2026-12-15', type: 'Income', amount: 1440, status: 'Completed' },
      { id: 'tx-5', title: 'Copyright Project — Invoice #1042', client: 'Veritas Legal Media', date: '2026-12-14', type: 'Income', amount: 640, status: 'Pending' },
      { id: 'tx-6', title: 'Analytics Dashboard Build — Deposit', client: 'Veloce Telemetry', date: '2026-12-10', type: 'Income', amount: 760, status: 'Pending' }
    ],
    conversations: [
      {
        id: 'conv-1',
        name: 'Randy Gouse',
        role: 'Cybersecurity specialist',
        avatar: AVATARS.randy,
        online: true,
        unread: 2,
        lastTime: '10:42 AM',
        messages: [
          { sender: 'them', text: 'Hey Elena! Just reviewed the API auth flow on the Web Development Project.', time: '10:35 AM' },
          { sender: 'me', text: 'Awesome, thanks Randy! Did the OAuth token rotation look solid?', time: '10:38 AM' },
          { sender: 'them', text: 'Yes, spotless. I left one small suggestion on rate-limiting headers.', time: '10:42 AM' }
        ]
      },
      {
        id: 'conv-2',
        name: 'Giana Schleifer',
        role: 'UX/UI Designer',
        avatar: AVATARS.giana,
        online: true,
        unread: 0,
        lastTime: 'Yesterday',
        messages: [
          { sender: 'them', text: 'Uploaded the updated Indigo design tokens for HEROES v2!', time: 'Yesterday' },
          { sender: 'me', text: 'Love the contrast ratios. Pushing to production today.', time: 'Yesterday' }
        ]
      },
      {
        id: 'conv-3',
        name: 'Clara Lindqvist',
        role: 'Product Strategist',
        avatar: AVATARS.elena,
        online: false,
        unread: 1,
        lastTime: 'Dec 22',
        messages: [
          { sender: 'them', text: 'Can we schedule a 20-minute sync on Q1 proposal targets?', time: 'Dec 22' }
        ]
      }
    ],
    notifications: [
      { id: 'n-1', title: 'Payment received ($1,280)', desc: 'Nordic Cloud GmbH settled Web Development Project.', time: '12m ago', read: false, icon: 'check-circle-2', color: 'text-emerald-600 bg-emerald-50' },
      { id: 'n-2', title: 'New message from Randy Gouse', desc: 'Left a security review note on your API endpoints.', time: '1h ago', read: false, icon: 'message-square', color: 'text-brand-600 bg-brand-50' },
      { id: 'n-3', title: 'Proposal moved to Interview', desc: 'Kora Pay AG shortlisted your proposal for Q1.', time: '3h ago', read: false, icon: 'sparkles', color: 'text-accent-600 bg-accent-50' }
    ]
  };
}
