import type {ActivityItem, CalEvent, CallMessage, Client, MemoryNote, Skill, Task} from '../../shared/types.js';
import {daysAgo, tomorrowAt} from './time.js';

export function buildSeedEvents(now = new Date()): CalEvent[] {
  return [
    {id: 'ev_1', title: 'Northside Dental — SEO Audit', start: tomorrowAt(9, 0, now), end: tomorrowAt(10, 0, now), status: 'busy', clientName: 'Northside Dental', source: 'local'},
    {id: 'ev_2', title: 'Team stand-up', start: tomorrowAt(10, 0, now), end: tomorrowAt(11, 0, now), status: 'busy', source: 'local'},
    {id: 'ev_3', title: 'Lunch', start: tomorrowAt(12, 0, now), end: tomorrowAt(13, 0, now), status: 'busy', source: 'local'},
    {id: 'ev_4', title: 'Peak Roofing — Strategy Call', start: tomorrowAt(14, 0, now), end: tomorrowAt(15, 0, now), status: 'busy', clientName: 'Peak Roofing', source: 'local'},
    {id: 'ev_5', title: 'Content review', start: tomorrowAt(16, 0, now), end: tomorrowAt(17, 0, now), status: 'busy', source: 'local'},
  ];
}

export function buildSeedClients(now = Date.now()): Client[] {
  const specs: Array<[string, string, string, number, number, string[]]> = [
    ['Emma Vance', 'Luna Bakery', 'Website Redesign', 84, 1, ['Requested new online cake ordering flow', 'Interested in local Google visibility']],
    ['Marcus Reid', 'Peak Roofing', 'Local SEO & Ads', 95, 2, ['Fixed roof leak promo campaign performed +42%', 'Prepare Q2 lead funnel agenda for call']],
    ['Dr. Priya Nair', 'Northside Dental', 'Monthly SEO', 88, 3, ['New patient bookings up 28% this month', 'Reviewing implant landing page copy']],
    ['Clara Brooks', 'Copper Kettle Cafe', 'Google Maps & Reviews', 36, 44, ['Autumn menu campaign finished last month', 'No reply since October check-in']],
    ['Owen Patel', 'Pine Landscaping', 'Lead Generation', 30, 52, ['Paused winter ads; spring lawn prep coming up', 'Needs refreshed seasonal estimate form']],
    ['Hannah Lim', 'Lumen Opticians', 'Website & Booking', 28, 47, ['Asked about eyewear catalog update', 'Quiet for over 6 weeks']],
    ['Liam O’Connor', 'Harbor Fitness', 'Retention Funnels', 76, 5, ['Running January membership promo', 'Happy with weekly reporting']],
    ['Nadia Chen', 'Velvet Florist', 'E-commerce SEO', 62, 18, ['Mother’s Day keyword planning upcoming', 'Cooling off — check in next week']],
    ['Devon Cole', 'Summit Solar', 'Paid Search', 91, 4, ['High-ticket residential solar leads', 'Wants landing page A/B test']],
    ['Maya Alverez', 'BrightSpark Tutors', 'Content Strategy', 54, 22, ['Blog traffic steady; needs exam-season push']],
    ['Ethan Ross', 'Ironworks Gym', 'Local Reviews', 41, 36, ['Quiet for 36 days; automate review replies']],
    ['Sofia Morales', 'BlueWave Plumbing', 'Emergency Call Funnel', 79, 6, ['24/7 dispatch page live', 'Strong mobile conversion rate']],
    ['Noah Bennett', 'Cedar Creek Vet', 'Appointment SEO', 49, 25, ['Asked about pet wellness blog series']],
    ['Aisha Khan', 'Aura MedSpa', 'Booking Automation', 86, 3, ['High inquiry volume on Instagram']],
    ['Lucas Meyer', 'Metro Auto Glass', 'Local Pack SEO', 33, 39, ['Quiet for 39 days; competitor gained 12 reviews']],
    ['Chloe Grant', 'Oak & Stone Interiors', 'Portfolio Site', 68, 12, ['Sent kitchen remodel photos for gallery']],
    ['Victor Silva', 'Apex Electricians', 'Google Business Profile', 44, 34, ['Needs follow-up on EV charger service page']],
    ['Grace Park', 'Koi Sushi Bar', 'Local Delivery SEO', 72, 8, ['Menu schema markup boosted impressions']],
  ];
  return specs.map(([name, company, service, activityScore, ago, notes], i) => ({
    id: `cl_${i + 1}`,
    name,
    company,
    service,
    activityScore,
    lastContactAt: daysAgo(ago, now),
    notes,
  }));
}

export function buildSeedSkills(now = Date.now()): Skill[] {
  return [
    {
      id: 'sk_1',
      name: 'reply_to_review',
      description: 'Replies to Google reviews in a warm, personal way while owning any issue.',
      code: `function run(input) {
  const text = String(input || '').trim();
  const hasIssue = /reschedul|late|wait|delay|sorry|problem|issue|twice/i.test(text);
  if (hasIssue) {
    return "Thank you so much for sharing your honest feedback! We're glad we got the job sorted out for you, and we sincerely apologize for the rescheduling bumps along the way. We're tightening up our scheduling so your next visit is seamless—we'd love to welcome you back anytime.";
  }
  return "Thank you so much for the wonderful review! Feedback like yours makes our whole team's day. We truly appreciate your support and look forward to helping you again soon.";
}`,
      sampleInput: 'Peak Roofing fixed our leak in one afternoon, but the first visit was rescheduled twice.',
      lastTestOutput:
        "Thank you so much for sharing your honest feedback! We're glad we got the job sorted out for you, and we sincerely apologize for the rescheduling bumps along the way. We're tightening up our scheduling so your next visit is seamless—we'd love to welcome you back anytime.",
      sandboxPassed: true,
      createdAt: now - 3_600_000,
    },
  ];
}

export function buildSeedTasks(): Task[] {
  return [
    {id: 'tk_1', title: 'Review drafted follow-ups for Copper Kettle Cafe & Pine Landscaping', done: false},
    {id: 'tk_2', title: 'Prepare Q2 lead funnel agenda for Peak Roofing call', done: false},
    {id: 'tk_3', title: 'Confirm Northside Dental SEO audit slides', done: true},
  ];
}

export function buildSeedMemories(now = Date.now()): MemoryNote[] {
  return [
    {
      id: 'mem_1',
      title: 'Peak Roofing — Client Dossier',
      content: 'Primary contact: Marcus Reid. Running local SEO & emergency repair ads. Last campaign lifted inbound calls by 42%. Wants to expand into gutter replacement this quarter.',
      tags: ['peak roofing', 'client', 'ads', 'agenda'],
      at: now - 86_400_000 * 2,
    },
    {
      id: 'mem_2',
      title: 'Luna Bakery — Inbound Lead',
      content: 'Emma from Luna Bakery wants a redesigned website with custom cake pre-orders and stronger Google Maps ranking.',
      tags: ['luna bakery', 'emma', 'website'],
      at: now - 86_400_000,
    },
    {
      id: 'mem_3',
      title: 'Quiet Client Playbook',
      content: 'Any client with no touchpoint in 30+ days gets a short, helpful check-in note referencing their service and one concrete growth idea—always saved as a draft for review.',
      tags: ['quiet clients', 'follow-up', 'playbook'],
      at: now - 86_400_000 * 5,
    },
  ];
}

export function buildSeedActivity(now = Date.now()): ActivityItem[] {
  return [
    {id: 'act_1', kind: 'system', text: 'Spectrum Agent OS booted 100% offline (0 cloud calls)', at: now - 600_000},
    {id: 'act_2', kind: 'skill', text: 'Sandboxed & installed skill: reply_to_review', at: now - 300_000},
    {id: 'act_3', kind: 'city', text: 'Indexed 18 clients into local Second Brain vector store', at: now - 120_000},
  ];
}

export function buildSeedCallMessages(now = Date.now()): CallMessage[] {
  return [
    {
      id: 'cm_1',
      speaker: 'agent',
      text: "Good afternoon, Spectrum Office. I'm Spectrum—how can I help you today?",
      at: now - 45_000,
    },
    {
      id: 'cm_2',
      speaker: 'caller',
      text: "Hi! This is Emma from Luna Bakery. I'd love to book a call about a new website and ranking on Google.",
      heardByWhisper: true,
      at: now - 30_000,
    },
    {
      id: 'cm_3',
      speaker: 'agent',
      text: 'That sounds great, Emma. Looking at tomorrow’s calendar, we have free slots at 11:00 AM, 1:00 PM, 3:00 PM, and 5:00 PM. Which time works best for you?',
      at: now - 18_000,
    },
  ];
}
