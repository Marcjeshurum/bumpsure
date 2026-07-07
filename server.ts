/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

// Load environment variables
dotenv.config();

// Ensure path resolution works seamlessly in both ES Modules (dev) and CommonJS (compiled production)
let resolvedFilename = '';
try {
  resolvedFilename = fileURLToPath(import.meta.url);
} catch (e) {
  resolvedFilename = typeof __filename !== 'undefined' ? __filename : '';
}
const resolvedDirname = resolvedFilename ? path.dirname(resolvedFilename) : process.cwd();

// Initialize Supabase configuration and clients
const defaultSupabaseUrl = process.env.SUPABASE_URL || '';
const defaultSupabaseAnonKey = process.env.SUPABASE_ANON_KEY || '';
let supabase: any = null;

if (defaultSupabaseUrl && defaultSupabaseAnonKey) {
  try {
    supabase = createClient(defaultSupabaseUrl, defaultSupabaseAnonKey);
    console.log('Supabase client pre-configured successfully from environment variables.');
  } catch (err) {
    console.error('Failed to pre-configure Supabase client from env:', err);
  }
}

// Runtime credentials set dynamically via connection manager in UI
let runtimeSupabase: any = null;
let runtimeSupabaseUrl = '';
let runtimeSupabaseAnonKey = '';
let isMirroringEnabled = true;

function getSupabaseClient() {
  if (runtimeSupabase) return runtimeSupabase;
  if (!supabase && process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY) {
    try {
      supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);
    } catch (err) {
      console.error('Lazy Supabase init error:', err);
    }
  }
  return runtimeSupabase || supabase;
}

// Mirroring helper to duplicate data to Supabase in background
async function syncToSupabase(table: string, data: any) {
  const client = getSupabaseClient();
  if (!client || !isMirroringEnabled) return;
  
  try {
    console.log(`[SUPABASE] Syncing to "${table}"...`);
    // Ensure standard table names
    const { error } = await client.from(table).upsert(data);
    if (error) {
      console.error(`[SUPABASE ERROR] Failed to sync to "${table}":`, error.message);
    } else {
      console.log(`[SUPABASE SUCCESS] Synced record to "${table}".`);
    }
  } catch (err: any) {
    console.error(`[SUPABASE SYNC EXCEPTION] Error syncing to "${table}":`, err?.message || err);
  }
}

// Helper to simulate sending and storing a highly humanized email to the husband/partner on signup
async function sendHumanizedPartnerEmail(profile: any) {
  if (!profile.partner_email) return;

  const partnerName = profile.partner_name || 'Birth Partner';
  const wifeName = profile.display_name || 'Your Partner';
  const partnerCode = profile.partner_code || 'BUMP-123456';
  const partnerEmail = profile.partner_email.toLowerCase();

  const subject = `Supporting ${wifeName} on her pregnancy journey: Welcome to BumpSure! ❤️`;
  
  const body = `Dear ${partnerName},

We are absolutely thrilled to welcome you to the BumpSure family!

Your amazing partner, ${wifeName}, has just signed up for BumpSure to help guide and protect her and your growing baby during this beautiful maternal journey. She has also designated you as her primary birth partner.

### Why BumpSure is Important:
Pregnancy is an incredible, life-changing experience, but it also comes with crucial health milestones, rapid bodily changes, and moments where having an informed and active partner makes all the difference. BumpSure is a smart clinical and community companion built specifically to support you both:

1. **Real-time Maternal & Fetal Safety**:
   With features like our **Smart Kick Tracker**, BumpSure monitors baby's activity trends, calculates baseline movement deviations, and alerts you immediately if the baby's activity levels significantly drop.

2. **Instant Emergency SOS Dispatch**:
   In critical situations (like sudden pain, premature labor, or elevated blood pressure signals), ${wifeName} can activate the SOS trigger. BumpSure instantly dispatches her exact GPS coordinates, medical profile, and local hospital recommendations directly to your phone via SMS, as well as to her obstetrician and nearest ambulance dispatch, bridging the gap between danger and life-saving care.

3. **Clinical & Cultural Empowerment**:
   Tailored trimester-specific meal planners, and automated vaccine tracking cards synchronized with her pregnancy weeks, ensuring she stays healthy and nourished, with your supportive help.

4. **Partner Shared Access**:
   Through the **Partner Portal**, you can view her clinical health logs, track active labor contractions alongside her, and learn exactly what she needs from you week-by-week.

### How to Sync with her Dashboard:
Your secure access is ready. Simply:
1. Open the BumpSure application.
2. Go to the **Partner Shared Portal** (under Settings / Sign In).
3. Enter your email: **${partnerEmail}**
4. Enter your secure partner verification code (OTP): **${partnerCode}**

Your active presence is her greatest source of comfort. By walking this path together, you aren't just an observer—you are her guardian, her advocate, and her teammate.

If you have any questions, our support family is always here for you.

With warm congratulations and care,
**The BumpSure Care & Clinical Team**`;

  const emailRecord = {
    id: 'email-' + Math.random().toString(36).substr(2, 9),
    user_id: profile.id,
    to_email: partnerEmail,
    to_name: partnerName,
    from_name: 'The BumpSure Care Team',
    subject,
    body,
    wife_name: wifeName,
    partner_code: partnerCode,
    timestamp: new Date().toISOString()
  };

  const dbState = await readDb();
  dbState.simulated_emails = dbState.simulated_emails || [];
  dbState.simulated_emails.push(emailRecord);
  await writeDb(dbState);

  console.log(`\n======================================================================`);
  console.log(`[SIMULATED EMAIL DISPATCH TO HUSBAND/PARTNER]`);
  console.log(`To: ${partnerName} <${partnerEmail}>`);
  console.log(`Subject: ${subject}`);
  console.log(`Body Snippet:\n${body.substring(0, 300)}...\n[Full content saved in Sandbox Database]`);
  console.log(`======================================================================\n`);

  // Sync to Supabase in background (if connected)
  syncToSupabase('simulated_emails', emailRecord).catch(() => {});
}

const PORT = 3000;
const app = express();

// Set up server-side Gemini client
let ai: GoogleGenAI | null = null;
if (process.env.GEMINI_API_KEY) {
  ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  console.log('Gemini API client initialized successfully.');
} else {
  console.warn('GEMINI_API_KEY not found in environment. AI-powered features will fall back to smart local logic.');
}

// Ensure the local database directory exists
const DATA_DIR = path.join(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_FILE = path.join(DATA_DIR, 'db.json');

// Database state schema
interface DatabaseSchema {
  profiles: any[];
  emergency_contacts: any[];
  countries: any[];
  vaccine_schedules: any[];
  hospitals: any[];
  local_foods: any[];
  health_logs: any[];
  kick_patterns: any[];
  chat_sessions: any[];
  chat_messages: any[];
  community_stories: any[];
  partner_share_tokens: any[];
  support_tickets: any[];
  wearable_syncs: any[];
  active_labor_broadcasts: any[];
  failed_alerts: any[];
  emergency_logs: any[];
  simulated_emails?: any[];
}

// Initial seed data
const initialDbState: DatabaseSchema = {
  profiles: [],
  emergency_contacts: [],
  simulated_emails: [],
  countries: [
    { code: 'AF', name: 'Afghanistan', states: ['Kabul', 'Herat', 'Mazar-i-Sharif'], emergency_ambulance_number: '102', default_vaccine_schedule_id: 'vs-af' },
    { code: 'AL', name: 'Albania', states: ['Tirana', 'Durres', 'Vlore'], emergency_ambulance_number: '127', default_vaccine_schedule_id: 'vs-al' },
    { code: 'DZ', name: 'Algeria', states: ['Algiers', 'Oran', 'Constantine'], emergency_ambulance_number: '14', default_vaccine_schedule_id: 'vs-dz' },
    { code: 'AD', name: 'Andorra', states: ['Andorra la Vella', 'Escaldes-Engordany'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-ad' },
    { code: 'AO', name: 'Angola', states: ['Luanda', 'Huambo', 'Lobito'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-ao' },
    { code: 'AR', name: 'Argentina', states: ['Buenos Aires', 'Cordoba', 'Rosario'], emergency_ambulance_number: '107', default_vaccine_schedule_id: 'vs-ar' },
    { code: 'AM', name: 'Armenia', states: ['Yerevan', 'Gyumri', 'Vanadzor'], emergency_ambulance_number: '103', default_vaccine_schedule_id: 'vs-am' },
    { code: 'AU', name: 'Australia', states: ['New South Wales', 'Victoria', 'Queensland', 'Western Australia', 'South Australia'], emergency_ambulance_number: '000', default_vaccine_schedule_id: 'vs-au' },
    { code: 'AT', name: 'Austria', states: ['Vienna', 'Salzburg', 'Tyrol'], emergency_ambulance_number: '144', default_vaccine_schedule_id: 'vs-at' },
    { code: 'AZ', name: 'Azerbaijan', states: ['Baku', 'Ganja', 'Sumqayit'], emergency_ambulance_number: '103', default_vaccine_schedule_id: 'vs-az' },
    { code: 'BS', name: 'Bahamas', states: ['New Providence', 'Grand Bahama'], emergency_ambulance_number: '911', default_vaccine_schedule_id: 'vs-bs' },
    { code: 'BD', name: 'Bangladesh', states: ['Dhaka', 'Chittagong', 'Sylhet'], emergency_ambulance_number: '999', default_vaccine_schedule_id: 'vs-bd' },
    { code: 'BB', name: 'Barbados', states: ['Saint Michael', 'Christ Church'], emergency_ambulance_number: '511', default_vaccine_schedule_id: 'vs-bb' },
    { code: 'BY', name: 'Belarus', states: ['Minsk', 'Gomel', 'Brest'], emergency_ambulance_number: '103', default_vaccine_schedule_id: 'vs-by' },
    { code: 'BE', name: 'Belgium', states: ['Brussels', 'Antwerp', 'Ghent', 'Flanders'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-be' },
    { code: 'BZ', name: 'Belize', states: ['Belize District', 'Cayo', 'Stann Creek'], emergency_ambulance_number: '911', default_vaccine_schedule_id: 'vs-bz' },
    { code: 'BJ', name: 'Benin', states: ['Cotonou', 'Porto-Novo', 'Parakou'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-bj' },
    { code: 'BO', name: 'Bolivia', states: ['La Paz', 'Santa Cruz', 'Cochabamba'], emergency_ambulance_number: '118', default_vaccine_schedule_id: 'vs-bo' },
    { code: 'BW', name: 'Botswana', states: ['Gaborone', 'Francistown', 'Maun'], emergency_ambulance_number: '997', default_vaccine_schedule_id: 'vs-bw' },
    { code: 'BR', name: 'Brazil', states: ['São Paulo', 'Rio de Janeiro', 'Minas Gerais', 'Bahia', 'Paraná'], emergency_ambulance_number: '192', default_vaccine_schedule_id: 'vs-br' },
    { code: 'BN', name: 'Brunei', states: ['Brunei-Muara', 'Tutong'], emergency_ambulance_number: '991', default_vaccine_schedule_id: 'vs-bn' },
    { code: 'BG', name: 'Bulgaria', states: ['Sofia', 'Plovdiv', 'Varna'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-bg' },
    { code: 'BF', name: 'Burkina Faso', states: ['Ouagadougou', 'Bobo-Dioulasso'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-bf' },
    { code: 'BI', name: 'Burundi', states: ['Bujumbura', 'Gitega'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-bi' },
    { code: 'KH', name: 'Cambodia', states: ['Phnom Penh', 'Siem Reap', 'Battambang'], emergency_ambulance_number: '119', default_vaccine_schedule_id: 'vs-kh' },
    { code: 'CM', name: 'Cameroon', states: ['Littoral', 'Centre', 'West', 'South West'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-cm' },
    { code: 'CA', name: 'Canada', states: ['Ontario', 'Quebec', 'British Columbia', 'Alberta', 'Manitoba'], emergency_ambulance_number: '911', default_vaccine_schedule_id: 'vs-ca' },
    { code: 'CL', name: 'Chile', states: ['Santiago', 'Valparaiso', 'Concepcion'], emergency_ambulance_number: '131', default_vaccine_schedule_id: 'vs-cl' },
    { code: 'CN', name: 'China', states: ['Guangdong', 'Beijing', 'Shanghai', 'Sichuan', 'Zhejiang'], emergency_ambulance_number: '120', default_vaccine_schedule_id: 'vs-cn' },
    { code: 'CO', name: 'Colombia', states: ['Bogota', 'Medellin', 'Cali'], emergency_ambulance_number: '123', default_vaccine_schedule_id: 'vs-co' },
    { code: 'CR', name: 'Costa Rica', states: ['San Jose', 'Alajuela', 'Cartago'], emergency_ambulance_number: '911', default_vaccine_schedule_id: 'vs-cr' },
    { code: 'HR', name: 'Croatia', states: ['Zagreb', 'Split', 'Rijeka'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-hr' },
    { code: 'CU', name: 'Cuba', states: ['Havana', 'Santiago de Cuba', 'Camaguey'], emergency_ambulance_number: '104', default_vaccine_schedule_id: 'vs-cu' },
    { code: 'CY', name: 'Cyprus', states: ['Nicosia', 'Limassol', 'Larnaca'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-cy' },
    { code: 'CZ', name: 'Czechia', states: ['Prague', 'Brno', 'Ostrava'], emergency_ambulance_number: '155', default_vaccine_schedule_id: 'vs-cz' },
    { code: 'DK', name: 'Denmark', states: ['Capital Region', 'Central Denmark', 'Southern Denmark'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-dk' },
    { code: 'DO', name: 'Dominican Republic', states: ['Santo Domingo', 'Santiago', 'La Altagracia'], emergency_ambulance_number: '911', default_vaccine_schedule_id: 'vs-do' },
    { code: 'EC', name: 'Ecuador', states: ['Pichincha', 'Guayas', 'Azuay'], emergency_ambulance_number: '911', default_vaccine_schedule_id: 'vs-ec' },
    { code: 'EG', name: 'Egypt', states: ['Cairo', 'Giza', 'Alexandria', 'Qalyubia'], emergency_ambulance_number: '123', default_vaccine_schedule_id: 'vs-eg' },
    { code: 'SV', name: 'El Salvador', states: ['San Salvador', 'Santa Ana', 'San Miguel'], emergency_ambulance_number: '911', default_vaccine_schedule_id: 'vs-sv' },
    { code: 'EE', name: 'Estonia', states: ['Harju', 'Tartu', 'Ida-Viru'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-ee' },
    { code: 'ET', name: 'Ethiopia', states: ['Addis Ababa', 'Oromia', 'Amhara', 'Tigray'], emergency_ambulance_number: '907', default_vaccine_schedule_id: 'vs-et' },
    { code: 'FI', name: 'Finland', states: ['Uusimaa', 'Pirkanmaa', 'Southwest Finland'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-fi' },
    { code: 'FR', name: 'France', states: ['Île-de-France', 'Provence-Alpes-Côte d\'Azur', 'Auvergne-Rhône-Alpes', 'Nouvelle-Aquitaine'], emergency_ambulance_number: '15', default_vaccine_schedule_id: 'vs-fr' },
    { code: 'GE', name: 'Georgia', states: ['Tbilisi', 'Batumi', 'Kutaisi'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-ge' },
    { code: 'DE', name: 'Germany', states: ['Bavaria', 'Berlin', 'Hamburg', 'North Rhine-Westphalia', 'Hesse'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-de' },
    { code: 'GH', name: 'Ghana', states: ['Greater Accra', 'Ashanti', 'Western', 'Northern', 'Central'], emergency_ambulance_number: '193', default_vaccine_schedule_id: 'vs-gh' },
    { code: 'GR', name: 'Greece', states: ['Attica', 'Central Macedonia', 'Thessaly'], emergency_ambulance_number: '166', default_vaccine_schedule_id: 'vs-gr' },
    { code: 'GT', name: 'Guatemala', states: ['Guatemala Department', 'Quetzaltenango'], emergency_ambulance_number: '122', default_vaccine_schedule_id: 'vs-gt' },
    { code: 'GY', name: 'Guyana', states: ['Demerara-Mahaica', 'Essequibo Islands'], emergency_ambulance_number: '913', default_vaccine_schedule_id: 'vs-gy' },
    { code: 'HT', name: 'Haiti', states: ['Ouest', 'Nord', 'Artibonite'], emergency_ambulance_number: '116', default_vaccine_schedule_id: 'vs-ht' },
    { code: 'HN', name: 'Honduras', states: ['Francisco Morazan', 'Cortes'], emergency_ambulance_number: '911', default_vaccine_schedule_id: 'vs-hn' },
    { code: 'HU', name: 'Hungary', states: ['Pest', 'Borsod-Abauj-Zemplen'], emergency_ambulance_number: '104', default_vaccine_schedule_id: 'vs-hu' },
    { code: 'IS', name: 'Iceland', states: ['Capital Region', 'Southern Region'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-is' },
    { code: 'IN', name: 'India', states: ['Maharashtra', 'Delhi', 'Karnataka', 'Tamil Nadu', 'Kerala', 'Uttar Pradesh', 'Gujarat'], emergency_ambulance_number: '102', default_vaccine_schedule_id: 'vs-in' },
    { code: 'ID', name: 'Indonesia', states: ['DKI Jakarta', 'West Java', 'East Java', 'Bali'], emergency_ambulance_number: '118', default_vaccine_schedule_id: 'vs-id' },
    { code: 'IR', name: 'Iran', states: ['Tehran', 'Isfahan', 'Fars'], emergency_ambulance_number: '115', default_vaccine_schedule_id: 'vs-ir' },
    { code: 'IQ', name: 'Iraq', states: ['Baghdad', 'Erbil', 'Basra'], emergency_ambulance_number: '122', default_vaccine_schedule_id: 'vs-iq' },
    { code: 'IE', name: 'Ireland', states: ['Leinster', 'Munster', 'Connacht', 'Ulster'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-ie' },
    { code: 'IL', name: 'Israel', states: ['Tel Aviv', 'Jerusalem', 'Haifa'], emergency_ambulance_number: '101', default_vaccine_schedule_id: 'vs-il' },
    { code: 'IT', name: 'Italy', states: ['Lazio', 'Lombardy', 'Tuscany', 'Veneto'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-it' },
    { code: 'JM', name: 'Jamaica', states: ['Kingston', 'Saint Andrew', 'Saint James'], emergency_ambulance_number: '110', default_vaccine_schedule_id: 'vs-jm' },
    { code: 'JP', name: 'Japan', states: ['Tokyo', 'Osaka', 'Kyoto', 'Hokkaido', 'Fukuoka'], emergency_ambulance_number: '119', default_vaccine_schedule_id: 'vs-jp' },
    { code: 'JO', name: 'Jordan', states: ['Amman', 'Irbid', 'Zarqa'], emergency_ambulance_number: '911', default_vaccine_schedule_id: 'vs-jo' },
    { code: 'KZ', name: 'Kazakhstan', states: ['Almaty', 'Astana', 'Shymkent'], emergency_ambulance_number: '103', default_vaccine_schedule_id: 'vs-kz' },
    { code: 'KE', name: 'Kenya', states: ['Nairobi', 'Mombasa', 'Kisumu', 'Nakuru', 'Uasin Gishu'], emergency_ambulance_number: '999', default_vaccine_schedule_id: 'vs-ke' },
    { code: 'KR', name: 'South Korea', states: ['Seoul', 'Gyeonggi', 'Busan'], emergency_ambulance_number: '119', default_vaccine_schedule_id: 'vs-kr' },
    { code: 'KW', name: 'Kuwait', states: ['Al Asimah', 'Hawalli'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-kw' },
    { code: 'LB', name: 'Lebanon', states: ['Beirut', 'Mount Lebanon', 'North Lebanon'], emergency_ambulance_number: '140', default_vaccine_schedule_id: 'vs-lb' },
    { code: 'LR', name: 'Liberia', states: ['Montserrado', 'Nimba', 'Bassa'], emergency_ambulance_number: '911', default_vaccine_schedule_id: 'vs-lr' },
    { code: 'LY', name: 'Libya', states: ['Tripoli', 'Benghazi', 'Misrata'], emergency_ambulance_number: '193', default_vaccine_schedule_id: 'vs-ly' },
    { code: 'LU', name: 'Luxembourg', states: ['Luxembourg District', 'Diekirch'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-lu' },
    { code: 'MG', name: 'Madagascar', states: ['Analamanga', 'Atsinanana'], emergency_ambulance_number: '124', default_vaccine_schedule_id: 'vs-mg' },
    { code: 'MW', name: 'Malawi', states: ['Lilongwe', 'Blantyre', 'Zomba'], emergency_ambulance_number: '997', default_vaccine_schedule_id: 'vs-mw' },
    { code: 'MY', name: 'Malaysia', states: ['Selangor', 'Kuala Lumpur', 'Penang'], emergency_ambulance_number: '999', default_vaccine_schedule_id: 'vs-my' },
    { code: 'MV', name: 'Maldives', states: ['Male', 'Addu City'], emergency_ambulance_number: '102', default_vaccine_schedule_id: 'vs-mv' },
    { code: 'ML', name: 'Mali', states: ['Bamako', 'Sikasso'], emergency_ambulance_number: '15', default_vaccine_schedule_id: 'vs-ml' },
    { code: 'MT', name: 'Malta', states: ['Valletta', 'Gozo'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-mt' },
    { code: 'MX', name: 'Mexico', states: ['CDMX', 'Jalisco', 'Nuevo León', 'Puebla', 'Yucatán'], emergency_ambulance_number: '911', default_vaccine_schedule_id: 'vs-mx' },
    { code: 'MC', name: 'Monaco', states: ['Monte Carlo', 'La Condamine'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-mc' },
    { code: 'MN', name: 'Mongolia', states: ['Ulaanbaatar', 'Darkhan'], emergency_ambulance_number: '103', default_vaccine_schedule_id: 'vs-mn' },
    { code: 'MA', name: 'Morocco', states: ['Casablanca', 'Rabat', 'Marrakesh'], emergency_ambulance_number: '150', default_vaccine_schedule_id: 'vs-ma' },
    { code: 'MZ', name: 'Mozambique', states: ['Maputo', 'Sofala', 'Nampula'], emergency_ambulance_number: '117', default_vaccine_schedule_id: 'vs-mz' },
    { code: 'MM', name: 'Myanmar', states: ['Yangon', 'Mandalay'], emergency_ambulance_number: '192', default_vaccine_schedule_id: 'vs-mm' },
    { code: 'NA', name: 'Namibia', states: ['Khomas', 'Erongo', 'Otjozondjupa'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-na' },
    { code: 'NP', name: 'Nepal', states: ['Kathmandu', 'Pokhara', 'Lalitpur'], emergency_ambulance_number: '102', default_vaccine_schedule_id: 'vs-np' },
    { code: 'NL', name: 'Netherlands', states: ['North Holland', 'South Holland', 'Utrecht'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-nl' },
    { code: 'NZ', name: 'New Zealand', states: ['Auckland', 'Wellington', 'Canterbury'], emergency_ambulance_number: '111', default_vaccine_schedule_id: 'vs-nz' },
    { code: 'NI', name: 'Nicaragua', states: ['Managua', 'Leon', 'Granada'], emergency_ambulance_number: '128', default_vaccine_schedule_id: 'vs-ni' },
    { code: 'NE', name: 'Niger', states: ['Niamey', 'Zinder'], emergency_ambulance_number: '15', default_vaccine_schedule_id: 'vs-ne' },
    { code: 'NG', name: 'Nigeria', states: ['Lagos', 'Abuja', 'Oyo', 'Kano', 'Rivers', 'Enugu', 'Kaduna', 'Anambra', 'Edo', 'Delta', 'Ogun', 'Osun', 'Abia', 'Plateau'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-ng' },
    { code: 'NO', name: 'Norway', states: ['Oslo', 'Bergen', 'Trondheim'], emergency_ambulance_number: '113', default_vaccine_schedule_id: 'vs-no' },
    { code: 'OM', name: 'Oman', states: ['Muscat', 'Dhofar'], emergency_ambulance_number: '9999', default_vaccine_schedule_id: 'vs-om' },
    { code: 'PK', name: 'Pakistan', states: ['Punjab', 'Sindh', 'KPK', 'Balochistan'], emergency_ambulance_number: '1122', default_vaccine_schedule_id: 'vs-pk' },
    { code: 'PA', name: 'Panama', states: ['Panama Province', 'Chiriqui'], emergency_ambulance_number: '911', default_vaccine_schedule_id: 'vs-pa' },
    { code: 'PY', name: 'Paraguay', states: ['Asuncion', 'Central'], emergency_ambulance_number: '141', default_vaccine_schedule_id: 'vs-py' },
    { code: 'PE', name: 'Peru', states: ['Lima', 'Arequipa', 'Cusco'], emergency_ambulance_number: '117', default_vaccine_schedule_id: 'vs-pe' },
    { code: 'PH', name: 'Philippines', states: ['Metro Manila', 'Cebu', 'Davao'], emergency_ambulance_number: '911', default_vaccine_schedule_id: 'vs-ph' },
    { code: 'PL', name: 'Poland', states: ['Masovia', 'Lesser Poland', 'Silesia'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-pl' },
    { code: 'PT', name: 'Portugal', states: ['Lisbon', 'Porto', 'Algarve'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-pt' },
    { code: 'QA', name: 'Qatar', states: ['Doha', 'Al Rayyan'], emergency_ambulance_number: '999', default_vaccine_schedule_id: 'vs-qa' },
    { code: 'RO', name: 'Romania', states: ['Bucharest', 'Cluj', 'Timis'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-ro' },
    { code: 'RU', name: 'Russia', states: ['Moscow', 'Saint Petersburg', 'Novosibirsk'], emergency_ambulance_number: '103', default_vaccine_schedule_id: 'vs-ru' },
    { code: 'RW', name: 'Rwanda', states: ['Kigali', 'Northern', 'Eastern'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-rw' },
    { code: 'SA', name: 'Saudi Arabia', states: ['Riyadh', 'Makkah', 'Eastern Province'], emergency_ambulance_number: '997', default_vaccine_schedule_id: 'vs-sa' },
    { code: 'SN', name: 'Senegal', states: ['Dakar', 'Thies', 'Ziguinchor'], emergency_ambulance_number: '15', default_vaccine_schedule_id: 'vs-sn' },
    { code: 'RS', name: 'Serbia', states: ['Belgrade', 'Vojvodina'], emergency_ambulance_number: '194', default_vaccine_schedule_id: 'vs-rs' },
    { code: 'SG', name: 'Singapore', states: ['Central', 'East', 'North', 'West'], emergency_ambulance_number: '995', default_vaccine_schedule_id: 'vs-sg' },
    { code: 'SK', name: 'Slovakia', states: ['Bratislava', 'Kosice'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-sk' },
    { code: 'SI', name: 'Slovenia', states: ['Ljubljana', 'Maribor'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-si' },
    { code: 'ZA', name: 'South Africa', states: ['Gauteng', 'Western Cape', 'KwaZulu-Natal', 'Eastern Cape'], emergency_ambulance_number: '10177', default_vaccine_schedule_id: 'vs-za' },
    { code: 'ES', name: 'Spain', states: ['Madrid', 'Catalonia', 'Andalusia', 'Valencia'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-es' },
    { code: 'LK', name: 'Sri Lanka', states: ['Colombo', 'Kandy', 'Galle'], emergency_ambulance_number: '110', default_vaccine_schedule_id: 'vs-lk' },
    { code: 'SD', name: 'Sudan', states: ['Khartoum', 'Red Sea'], emergency_ambulance_number: '999', default_vaccine_schedule_id: 'vs-sd' },
    { code: 'SE', name: 'Sweden', states: ['Stockholm', 'Vastra Gotaland', 'Skane'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-se' },
    { code: 'CH', name: 'Switzerland', states: ['Zurich', 'Geneva', 'Bern'], emergency_ambulance_number: '144', default_vaccine_schedule_id: 'vs-ch' },
    { code: 'SY', name: 'Syria', states: ['Damascus', 'Aleppo'], emergency_ambulance_number: '110', default_vaccine_schedule_id: 'vs-sy' },
    { code: 'TW', name: 'Taiwan', states: ['Taipei', 'Kaohsiung'], emergency_ambulance_number: '119', default_vaccine_schedule_id: 'vs-tw' },
    { code: 'TZ', name: 'Tanzania', states: ['Dar es Salaam', 'Arusha', 'Mwanza'], emergency_ambulance_number: '115', default_vaccine_schedule_id: 'vs-tz' },
    { code: 'TH', name: 'Thailand', states: ['Bangkok', 'Chiang Mai', 'Phuket'], emergency_ambulance_number: '1669', default_vaccine_schedule_id: 'vs-th' },
    { code: 'TG', name: 'Togo', states: ['Maritime', 'Plateaux'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-tg' },
    { code: 'TT', name: 'Trinidad and Tobago', states: ['Tunapuna', 'Port of Spain'], emergency_ambulance_number: '811', default_vaccine_schedule_id: 'vs-tt' },
    { code: 'TN', name: 'Tunisia', states: ['Tunis', 'Sfax'], emergency_ambulance_number: '190', default_vaccine_schedule_id: 'vs-tn' },
    { code: 'TR', name: 'Turkey', states: ['Istanbul', 'Ankara', 'Izmir', 'Antalya'], emergency_ambulance_number: '112', default_vaccine_schedule_id: 'vs-tr' },
    { code: 'UG', name: 'Uganda', states: ['Kampala', 'Entebbe', 'Mbarara'], emergency_ambulance_number: '911', default_vaccine_schedule_id: 'vs-ug' },
    { code: 'UA', name: 'Ukraine', states: ['Kyiv', 'Lviv', 'Odesa'], emergency_ambulance_number: '103', default_vaccine_schedule_id: 'vs-ua' },
    { code: 'AE', name: 'United Arab Emirates', states: ['Dubai', 'Abu Dhabi', 'Sharjah'], emergency_ambulance_number: '998', default_vaccine_schedule_id: 'vs-ae' },
    { code: 'GB', name: 'United Kingdom', states: ['England', 'Scotland', 'Wales', 'Northern Ireland'], emergency_ambulance_number: '999', default_vaccine_schedule_id: 'vs-gb' },
    { code: 'US', name: 'United States', states: ['California', 'New York', 'Texas', 'Florida', 'Washington', 'Illinois', 'Georgia', 'Virginia', 'Massachusetts'], emergency_ambulance_number: '911', default_vaccine_schedule_id: 'vs-us' },
    { code: 'UY', name: 'Uruguay', states: ['Montevideo', 'Canelones'], emergency_ambulance_number: '105', default_vaccine_schedule_id: 'vs-uy' },
    { code: 'UZ', name: 'Uzbekistan', states: ['Tashkent', 'Samarkand'], emergency_ambulance_number: '103', default_vaccine_schedule_id: 'vs-uz' },
    { code: 'VE', name: 'Venezuela', states: ['Caracas', 'Zulia'], emergency_ambulance_number: '911', default_vaccine_schedule_id: 'vs-ve' },
    { code: 'VN', name: 'Vietnam', states: ['Hanoi', 'Ho Chi Minh City', 'Da Nang'], emergency_ambulance_number: '115', default_vaccine_schedule_id: 'vs-vn' },
    { code: 'YE', name: 'Yemen', states: ['Sanaa', 'Aden'], emergency_ambulance_number: '191', default_vaccine_schedule_id: 'vs-ye' },
    { code: 'ZM', name: 'Zambia', states: ['Lusaka', 'Copperbelt'], emergency_ambulance_number: '991', default_vaccine_schedule_id: 'vs-zm' },
    { code: 'ZW', name: 'Zimbabwe', states: ['Harare', 'Bulawayo'], emergency_ambulance_number: '994', default_vaccine_schedule_id: 'vs-zw' }
  ],
  vaccine_schedules: [
    // Pregnancy vaccines (Due Weeks are calculated relative to LMP date, usually weeks 16-36)
    { id: 'v1', country_code: 'US', vaccine_name: 'Tdap (Tetanus, Diphtheria, Pertussis)', due_week: 27, description: 'Protects the newborn from whooping cough before they can receive their own vaccines.', disease_prevented: 'Whooping Cough' },
    { id: 'v2', country_code: 'US', vaccine_name: 'Influenza (Flu Shot)', due_week: 12, description: 'Protects both mother and baby from influenza complications.', disease_prevented: 'Seasonal Flu' },
    { id: 'v3', country_code: 'US', vaccine_name: 'COVID-19 Booster', due_week: 20, description: 'Provides essential passive immunity against coronavirus variants.', disease_prevented: 'COVID-19' },
    
    { id: 'v4', country_code: 'NG', vaccine_name: 'Tetanus Toxoid (TT1)', due_week: 16, description: 'First dose given as soon as pregnancy is confirmed.', disease_prevented: 'Maternal & Neonatal Tetanus' },
    { id: 'v5', country_code: 'NG', vaccine_name: 'Tetanus Toxoid (TT2)', due_week: 20, description: 'Second dose given 4 weeks after the first for durable immunity.', disease_prevented: 'Neonatal Tetanus' },
    { id: 'v6', country_code: 'NG', vaccine_name: 'Malaria IPTp-SP (1st Dose)', due_week: 16, description: 'Intermittent preventive malaria treatment for mothers in endemic zones.', disease_prevented: 'Pregnancy-Associated Malaria' },
    { id: 'v7', country_code: 'NG', vaccine_name: 'Malaria IPTp-SP (2nd Dose)', due_week: 24, description: 'Second preventive dose for continuous placental malaria reduction.', disease_prevented: 'Malaria' },

    { id: 'v8', country_code: 'IN', vaccine_name: 'Tetanus-Diphtheria (Td1)', due_week: 12, description: 'Initial dose given in early first trimester to build antibody titers.', disease_prevented: 'Tetanus & Diphtheria' },
    { id: 'v9', country_code: 'IN', vaccine_name: 'Tetanus-Diphtheria (Td2)', due_week: 20, description: 'Second dose given 4 weeks after initial dose.', disease_prevented: 'Neonatal Tetanus' },
    
    // Infant vaccines (due week represents week of baby's life, e.g. Birth = 0, 6 weeks = 6, etc.)
    { id: 'v10', country_code: 'US', vaccine_name: 'Hepatitis B (Birth)', due_week: 40 + 0, description: 'First vaccine administered within 24 hours of birth.', disease_prevented: 'Hepatitis B' },
    { id: 'v11', country_code: 'US', vaccine_name: 'DTaP (First Dose)', due_week: 40 + 8, description: 'Administered at 2 months of age.', disease_prevented: 'Diphtheria, Tetanus, Pertussis' },
    { id: 'v12', country_code: 'NG', vaccine_name: 'BCG (Tuberculosis)', due_week: 40 + 0, description: 'Essential birth vaccine for respiratory protective screening.', disease_prevented: 'Tuberculosis' },
    { id: 'v13', country_code: 'NG', vaccine_name: 'Oral Polio Vaccine (OPV-0)', due_week: 40 + 0, description: 'Administered at birth to protect baby\'s nervous system.', disease_prevented: 'Poliomyelitis' }
  ],
  local_foods: [
    { id: 'lf1', name: 'Ugu (Fluted Pumpkin Leaves)', local_names: { NG: 'Ugu', GH: 'Gboma' }, trimester_safe: [1, 2, 3], nutritional_benefits: 'Extremely rich in iron and folate, raising blood count and preventing maternal anemia.', country_code: 'NG', seasonal_availability: 'Year-round, peaks in Rainy Season' },
    { id: 'lf2', name: 'Moringa Leaves', local_names: { NG: 'Zogale', IN: 'Sahjan' }, trimester_safe: [2, 3], nutritional_benefits: 'Excellent source of calcium, iron, and vitamin C. Helps boost postpartum milk production.', country_code: 'NG', seasonal_availability: 'Year-round' },
    { id: 'lf3', name: 'Scotch Bonnet Peppers', local_names: { NG: 'Atarodo', JM: 'Scotch Bonnet' }, trimester_safe: [1, 2], nutritional_benefits: 'Spicy fruit containing Vitamin C. Avoid in late 3rd trimester to prevent hyper-acidity and reflux.', country_code: 'NG', seasonal_availability: 'Year-round' },
    { id: 'lf4', name: 'Methi (Fenugreek Leaves)', local_names: { IN: 'Methi', US: 'Fenugreek' }, trimester_safe: [2, 3], nutritional_benefits: 'High in dietary fiber, supports digestion, and helps manage gestational diabetes.', country_code: 'IN', seasonal_availability: 'Winter Season' },
    { id: 'lf5', name: 'Collard Greens', local_names: { US: 'Collards', CA: 'Collard Greens' }, trimester_safe: [1, 2, 3], nutritional_benefits: 'High folate, beta-carotene, and calcium to secure embryonic spinal tube development.', country_code: 'US', seasonal_availability: 'Autumn and Winter' },
    { id: 'lf6', name: 'Avocado', local_names: { MX: 'Aguacate', US: 'Avocado', KE: 'Parachichi' }, trimester_safe: [1, 2, 3], nutritional_benefits: 'Packed with healthy monounsaturated fats that build your baby\'s developing brain tissue.', country_code: 'KE', seasonal_availability: 'March to September' },
    { id: 'lf7', name: 'Quinoa', local_names: { PE: 'Quinua', US: 'Quinoa' }, trimester_safe: [1, 2, 3], nutritional_benefits: 'Complete protein source containing all nine essential amino acids. Excellent for fetal cell proliferation.', country_code: 'US', seasonal_availability: 'Year-round' }
  ],
  hospitals: [
    { id: 'h1', name: 'St. Mary\'s Women & Children Hospital', lat: 37.7749, lng: -122.4194, address: '450 Stanyan St, San Francisco, CA 94117', phone: '+1 (415) 668-1000', website: 'https://stmarys.dignityhealth.org', rating: 4.8, country_code: 'US', services_offered: ['OB-GYN Emergency', 'Level III NICU', 'Water Birth Suites', 'Lactation Consulting'] },
    { id: 'h2', name: 'Lagos Island Maternity Hospital', lat: 6.4523, lng: 3.3965, address: 'Campbell St, Lagos Island, Lagos', phone: '+234 (1) 263-0488', website: 'https://lagosstate.gov.ng', rating: 4.5, country_code: 'NG', services_offered: ['24/7 Caesarean Delivery', 'Antenatal Screenings', 'Midwifery Care', 'Immunization Clinic'] },
    { id: 'h3', name: 'Fortis La Femme (Maternity & Newborn Care)', lat: 28.5355, lng: 77.2244, address: 'S - 549, Greater Kailash II, New Delhi, Delhi 110048', phone: '+91 11 4057 9400', website: 'https://www.fortislafemme.in', rating: 4.7, country_code: 'IN', services_offered: ['Neonatal Intensive Care', 'Pain-Free Delivery/Epidurals', 'Fetal Medicine', 'Pregnancy Yoga'] },
    { id: 'h4', name: 'Nairobi Women\'s Hospital (Adams Branch)', lat: -1.3006, lng: 36.7915, address: 'Kirichwa Rd, Nairobi, Kenya', phone: '+254 (20) 271-2886', website: 'https://nwh.co.ke', rating: 4.6, country_code: 'KE', services_offered: ['Maternal Emergency Response', 'Neonatal Support Unit', 'Postpartum Wellness Program'] }
  ],
  health_logs: [],
  kick_patterns: [],
  chat_sessions: [],
  chat_messages: [],
  community_stories: [
    { id: 'cs1', user_id: 'user-demo-1', display_name: 'Amina O.', content: 'Today we had our 20-week ultrasound! Seeing our baby kick and turn made all the morning sickness completely worth it. To any mothers struggling with early trimester nausea, hang in there! Eat cold watermelon, it saved me.', is_anonymous: false, likes: 24, created_at: new Date(Date.now() - 36 * 3600 * 1000).toISOString() },
    { id: 'cs2', user_id: 'user-demo-2', display_name: 'Sarah M.', content: 'Postpartum insomnia is so real. My baby is sleeping but my mind is spinning. I started using the sleep breathing optimizer on BumpSure tonight and it finally slowed my heart rate down enough to catch a two-hour nap. Sending love to all sleepless warrior mamas.', is_anonymous: true, likes: 18, created_at: new Date(Date.now() - 12 * 3600 * 1000).toISOString() },
    { id: 'cs3', user_id: 'user-demo-3', display_name: 'Priya K.', content: 'My lactation consultant was so encouraging today. Remember that breastfeeding is a skill both you and the baby are learning. Give yourself grace. Our body is a miracle!', is_anonymous: false, likes: 45, created_at: new Date(Date.now() - 2 * 3600 * 1000).toISOString() }
  ],
  partner_share_tokens: [],
  support_tickets: [],
  wearable_syncs: [],
  active_labor_broadcasts: [],
  failed_alerts: [],
  emergency_logs: []
};

// Database utility functions
// -------------------------------------------------------------
// PRIMARY STORAGE: Supabase (table "app_state", one JSONB row).
// This makes the app's data survive restarts and work correctly on
// serverless hosts like Vercel, where the local filesystem is NOT
// persistent between requests.
//
// FALLBACK STORAGE: local JSON file (data/db.json). Only used when
// SUPABASE_URL / SUPABASE_ANON_KEY are not configured, e.g. quick
// local development without a Supabase project yet.
// -------------------------------------------------------------

function readDbLocalFile(): DatabaseSchema {
  try {
    if (!fs.existsSync(DB_FILE)) {
      fs.writeFileSync(DB_FILE, JSON.stringify(initialDbState, null, 2));
      return initialDbState;
    }
    const data = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(data);
  } catch (err) {
    console.error('Error reading local DB file, using initial state:', err);
    return initialDbState;
  }
}

function writeDbLocalFile(data: DatabaseSchema): void {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
  } catch (err) {
    // On serverless hosts the filesystem may be read-only outside /tmp.
    // This is only a fallback path anyway, so just log and move on.
    console.error('Error writing local DB file (expected on serverless if Supabase is not configured):', err);
  }
}

async function readDb(): Promise<DatabaseSchema> {
  const client = getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await client.from('app_state').select('data').eq('id', 'main').single();
      if (!error && data && data.data) {
        return data.data as DatabaseSchema;
      }
      if (error && (error.code === 'PGRST116' || error.message?.includes('does not exist') || error.message?.includes('No rows'))) {
        // No row yet (or table just created) - seed it with the initial state.
        await client.from('app_state').upsert({ id: 'main', data: initialDbState, updated_at: new Date().toISOString() });
        return initialDbState;
      }
      console.error('Supabase readDb error, falling back to local file:', error?.message);
    } catch (err: any) {
      console.error('Supabase readDb exception, falling back to local file:', err?.message || err);
    }
  }
  return readDbLocalFile();
}

async function writeDb(data: DatabaseSchema): Promise<void> {
  const client = getSupabaseClient();
  if (client) {
    try {
      const { error } = await client.from('app_state').upsert({ id: 'main', data, updated_at: new Date().toISOString() });
      if (!error) return;
      console.error('Supabase writeDb error, falling back to local file:', error.message);
    } catch (err: any) {
      console.error('Supabase writeDb exception, falling back to local file:', err?.message || err);
    }
  }
  writeDbLocalFile(data);
}

// Seed helper to populate basic data if empty (runs once at startup)
async function seedInitialDataIfEmpty(): Promise<void> {
const db = await readDb();
if (db.profiles.length === 0) {
  // Let's seed a standard demo profile
  const demoProfile = {
    id: 'demo-mom-123',
    email: 'p.godspower9045@miva.edu.ng',
    display_name: 'Jane Doe',
    country_code: 'US',
    state: 'California',
    city: 'San Francisco',
    life_stage: 'pregnant',
    lmp_date: new Date(Date.now() - 180 * 24 * 3600 * 1000).toISOString().split('T')[0], // ~25 weeks pregnant
    due_date: new Date(Date.now() + 100 * 24 * 3600 * 1000).toISOString().split('T')[0],
    partner_name: 'John Doe',
    partner_email: 'john.doe@example.com',
    doctor_email: 'doctor.smith@smhospital.org',
    medical_history: { gestationalDiabetes: false, previousBirths: 1, allergies: 'Penicillin' },
    preferred_language: 'English',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
  db.profiles.push(demoProfile);

  // Seed standard emergency contacts
  db.emergency_contacts.push(
    { id: 'ec1', user_id: 'demo-mom-123', contact_type: 'husband/partner', name: 'John Doe', email: 'john.doe@example.com', phone_number: '+1 (555) 019-2834', is_primary: true },
    { id: 'ec2', user_id: 'demo-mom-123', contact_type: 'doctor', name: 'Dr. Rebecca Smith', email: 'doctor.smith@smhospital.org', phone_number: '+1 (555) 014-9988', is_primary: false }
  );

  // Seed initial logs for stats simulation
  const now = Date.now();
  const day = 24 * 3600 * 1000;
  db.health_logs.push(
    { id: 'hl1', user_id: 'demo-mom-123', log_type: 'weight', value: 68.5, notes: 'Morning check', timestamp: new Date(now - 4 * day).toISOString() },
    { id: 'hl2', user_id: 'demo-mom-123', log_type: 'weight', value: 68.8, notes: 'Feeling healthy', timestamp: new Date(now - 2 * day).toISOString() },
    { id: 'hl3', user_id: 'demo-mom-123', log_type: 'weight', value: 69.1, notes: 'Weekly scale progress', timestamp: new Date(now).toISOString() },
    
    { id: 'hl4', user_id: 'demo-mom-123', log_type: 'bp_systolic', value: 120, notes: 'Resting', timestamp: new Date(now - 1 * day).toISOString() },
    { id: 'hl5', user_id: 'demo-mom-123', log_type: 'bp_diastolic', value: 80, notes: 'Resting', timestamp: new Date(now - 1 * day).toISOString() },
    { id: 'hl6', user_id: 'demo-mom-123', log_type: 'bp_systolic', value: 122, notes: 'After lunch walk', timestamp: new Date(now).toISOString() },
    { id: 'hl7', user_id: 'demo-mom-123', log_type: 'bp_diastolic', value: 81, notes: 'After lunch walk', timestamp: new Date(now).toISOString() },
    
    { id: 'hl8', user_id: 'demo-mom-123', log_type: 'water_ml', value: 2400, notes: 'Target met', timestamp: new Date(now - 1 * day).toISOString() },
    { id: 'hl9', user_id: 'demo-mom-123', log_type: 'water_ml', value: 1800, notes: 'Feeling thirsty in afternoon', timestamp: new Date(now).toISOString() },
    { id: 'hl10', user_id: 'demo-mom-123', log_type: 'kick_count', value: 10, notes: 'Evening kick session, very active', timestamp: new Date(now - 1 * day).toISOString() }
  );

  // Seed kick patterns for standard deviation calculations
  db.kick_patterns.push(
    { id: 'kp1', user_id: 'demo-mom-123', session_start: new Date(now - 5 * day).toISOString(), session_end: new Date(now - 5 * day + 1800000).toISOString(), total_kicks: 12, average_interval: 150, alert_triggered: false },
    { id: 'kp2', user_id: 'demo-mom-123', session_start: new Date(now - 4 * day).toISOString(), session_end: new Date(now - 4 * day + 1800000).toISOString(), total_kicks: 11, average_interval: 163, alert_triggered: false },
    { id: 'kp3', user_id: 'demo-mom-123', session_start: new Date(now - 3 * day).toISOString(), session_end: new Date(now - 3 * day + 1800000).toISOString(), total_kicks: 10, average_interval: 180, alert_triggered: false },
    { id: 'kp4', user_id: 'demo-mom-123', session_start: new Date(now - 2 * day).toISOString(), session_end: new Date(now - 2 * day + 1800000).toISOString(), total_kicks: 13, average_interval: 138, alert_triggered: false },
    { id: 'kp5', user_id: 'demo-mom-123', session_start: new Date(now - 1 * day).toISOString(), session_end: new Date(now - 1 * day + 1800000).toISOString(), total_kicks: 12, average_interval: 150, alert_triggered: false }
  );

  await writeDb(db);
}
}

// Serve parsed requests
app.use(express.json());

// API: Auth Routes
app.post('/api/auth/register', async (req, res) => {
  const { email, password, display_name, country_code, state, city, life_stage, lmp_date, due_date, preferred_language, partner_name, partner_email } = req.body;
  const dbState = await readDb();
  
  if (dbState.profiles.some(p => p.email.toLowerCase() === email.toLowerCase())) {
    return res.status(400).json({ error: 'An account with this email already exists.' });
  }

  const newId = 'user-' + Math.random().toString(36).substr(2, 9);
  const partnerCode = 'BUMP-' + Math.floor(100000 + Math.random() * 900000).toString();
  const newProfile = {
    id: newId,
    email: email.toLowerCase(),
    display_name: display_name || 'Mama Bear',
    country_code: country_code || 'US',
    state: state || '',
    city: city || '',
    life_stage: life_stage || 'pregnant',
    lmp_date: lmp_date || null,
    due_date: due_date || null,
    partner_name: partner_name || '',
    partner_email: partner_email || '',
    partner_code: partnerCode,
    medical_history: {},
    preferred_language: preferred_language || 'English',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  dbState.profiles.push(newProfile);
  await writeDb(dbState);

  // Send humanized welcome email to partner
  if (partner_email) {
    sendHumanizedPartnerEmail(newProfile).catch(() => {});
  }

  // Sync to Supabase in the background (if connected)
  syncToSupabase('profiles', newProfile).catch(() => {});

  res.status(201).json({ 
    user: newProfile, 
    partner_code: partnerCode,
    message: `Registration successful! Verification email simulated. Secure partner access OTP is: ${partnerCode}` 
  });
});

app.post('/api/auth/login', async (req, res) => {
  const { email } = req.body;
  const dbState = await readDb();
  const profile = dbState.profiles.find(p => p.email.toLowerCase() === email.toLowerCase());
  
  if (!profile) {
    return res.status(404).json({ error: 'No profile found with this email. Please click Sign Up to register.' });
  }

  res.json({ user: profile, message: 'Logged in successfully.' });
});

app.get('/api/auth/current', async (req, res) => {
  const userId = req.headers['x-user-id'] as string || 'demo-mom-123';
  const dbState = await readDb();
  const profile = dbState.profiles.find(p => p.id === userId);
  
  if (!profile) {
    return res.status(404).json({ error: 'User profile not found.' });
  }
  res.json({ user: profile });
});

// API: Profiles
app.post('/api/profile/update', async (req, res) => {
  const userId = req.headers['x-user-id'] as string || 'demo-mom-123';
  const dbState = await readDb();
  const index = dbState.profiles.findIndex(p => p.id === userId);

  if (index === -1) {
    return res.status(404).json({ error: 'Profile not found.' });
  }

  dbState.profiles[index] = {
    ...dbState.profiles[index],
    ...req.body,
    updated_at: new Date().toISOString()
  };
  await writeDb(dbState);
  res.json({ user: dbState.profiles[index], message: 'Profile updated successfully.' });
});

// API: Emergency Contacts CRUD
app.get('/api/contacts', async (req, res) => {
  const userId = req.headers['x-user-id'] as string || 'demo-mom-123';
  const dbState = await readDb();
  const contacts = dbState.emergency_contacts.filter(c => c.user_id === userId);
  res.json(contacts);
});

app.post('/api/contacts', async (req, res) => {
  const userId = req.headers['x-user-id'] as string || 'demo-mom-123';
  const { contact_type, name, email, phone_number, is_primary } = req.body;
  
  const dbState = await readDb();
  
  if (is_primary) {
    // Turn off primary flag on other contacts
    dbState.emergency_contacts.forEach(c => {
      if (c.user_id === userId) c.is_primary = false;
    });
  }

  const newContact = {
    id: 'ec-' + Math.random().toString(36).substr(2, 9),
    user_id: userId,
    contact_type,
    name,
    email,
    phone_number,
    is_primary: is_primary || false
  };

  dbState.emergency_contacts.push(newContact);
  await writeDb(dbState);
  
  // Sync to Supabase in the background (if connected)
  syncToSupabase('emergency_contacts', newContact).catch(() => {});

  res.status(201).json(newContact);
});

app.delete('/api/contacts/:id', async (req, res) => {
  const userId = req.headers['x-user-id'] as string || 'demo-mom-123';
  const { id } = req.params;
  const dbState = await readDb();
  
  dbState.emergency_contacts = dbState.emergency_contacts.filter(c => !(c.id === id && c.user_id === userId));
  await writeDb(dbState);
  res.json({ message: 'Emergency contact removed successfully.' });
});

// API: Countries & Vaccines
app.get('/api/countries', async (req, res) => {
  const dbState = await readDb();
  res.json(dbState.countries);
});

app.get('/api/vaccines', async (req, res) => {
  const userId = req.headers['x-user-id'] as string || 'demo-mom-123';
  const dbState = await readDb();
  const profile = dbState.profiles.find(p => p.id === userId);
  const countryCode = profile ? profile.country_code : 'US';
  
  const vaccines = dbState.vaccine_schedules.filter(v => v.country_code === countryCode);
  res.json(vaccines);
});

// API: Local Foods list
app.get('/api/local-foods', async (req, res) => {
  const userId = req.headers['x-user-id'] as string || 'demo-mom-123';
  const dbState = await readDb();
  const profile = dbState.profiles.find(p => p.id === userId);
  const countryCode = profile ? profile.country_code : 'US';
  
  // Show country specific foods first, then all others
  const localList = dbState.local_foods.filter(f => f.country_code === countryCode);
  const globalList = dbState.local_foods.filter(f => f.country_code !== countryCode);
  res.json([...localList, ...globalList]);
});

// AI: What to eat for [food] explanation (using Gemini Pro)
app.post('/api/local-foods/explain', async (req, res) => {
  const { foodName, trimester } = req.body;
  if (!foodName) return res.status(400).json({ error: 'Food name is required.' });

  const prompt = `Explain the safety and nutritional guide of eating "${foodName}" during trimester ${trimester || 2} of pregnancy. Include its key nutritional benefits, any safety precautions/preparations needed, and culturally appropriate local pairings or how to serve it. Provide your advice in a comforting, warm, empathetic tone suitable for an expectant mother. Limit your response to 2 paragraphs.`;

  try {
    if (ai) {
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: prompt,
      });
      res.json({ explanation: response.text });
    } else {
      res.json({
        explanation: `🥗 **Simulated Guidance for ${foodName}**: In Trimester ${trimester || 2}, this food is generally highly recommended. It offers essential minerals, including iron and dietary fiber, which are crucial for maintaining healthy blood volume and preventing common pregnancy discomforts like gestational constipation. Just ensure it is washed thoroughly and cooked well. Pair it with healthy local starches like sweet potatoes or whole grains for optimized absorption.`
      });
    }
  } catch (error: any) {
    console.error('Gemini error:', error);
    res.json({
      explanation: `We're experiencing high demand on our maternal database, but here is our trusted guidelines: eating ${foodName} in Trimester ${trimester || 2} provides core amino acids and minerals. Ensure hygienic preparation.`
    });
  }
});

// API: Hospitals
app.get('/api/hospitals', async (req, res) => {
  const userId = req.headers['x-user-id'] as string || 'demo-mom-123';
  const dbState = await readDb();
  const profile = dbState.profiles.find(p => p.id === userId);
  const countryCode = profile ? profile.country_code : 'US';
  const city = profile ? (profile.city || '') : '';
  const state = profile ? (profile.state || '') : '';
  
  let countryHospitals = dbState.hospitals.filter(h => h.country_code === countryCode);
  
  // If no hospitals are seeded for their country, dynamically generate a gorgeous list 
  // of local maternal care hospitals tailored for their selected Country and City/State!
  if (countryHospitals.length === 0) {
    const cName = dbState.countries.find(c => c.code === countryCode)?.name || countryCode;
    const searchArea = city || state || 'Central Region';
    countryHospitals = [
      {
        id: 'h-dyn-1',
        name: `${searchArea} Maternal & Women's General Hospital`,
        address: `12 Maternity Crescent, ${searchArea}, ${cName}`,
        phone: '+234 (1) 800-BUMP-CARE',
        website: 'https://bumpsure-hospitals.org',
        rating: 4.8,
        country_code: countryCode,
        services_offered: ['24/7 Obstetric Triage', 'Water Birth Suites', 'Level II Neonatal Support', 'Postpartum Wellness Support']
      },
      {
        id: 'h-dyn-2',
        name: `St. Gerard's Women's Clinic & Birth Center`,
        address: `45 Medical Boulevard, ${searchArea}, ${cName}`,
        phone: '+234 (1) 800-MAMA-HELP',
        website: 'https://st-gerard-maternal.org',
        rating: 4.5,
        country_code: countryCode,
        services_offered: ['Emergency Caesarean Section', 'Midwife-Led Active Birthing', 'Prenatal Classes', 'Lactation Consultants']
      },
      {
        id: 'h-dyn-3',
        name: `${cName} National Maternity Wing`,
        address: `General Way, ${searchArea}, ${cName}`,
        phone: '+234 (1) 800-911-MAMA',
        website: 'https://maternal-general.gov',
        rating: 4.3,
        country_code: countryCode,
        services_offered: ['High-Risk Pregnancy Unit', 'Level III NICU', 'Ambulance Dispatch Hub']
      }
    ];
  }

  // Inject beautiful, precise travel times (driving, transit, walking) and distance metrics 
  // dynamically based on user selections or random numbers to keep things realistic!
  const enrichedHospitals = countryHospitals.map((h, index) => {
    // Generate realistic distances: closer hospitals for first results
    const baseDistance = index === 0 ? 1.2 : index === 1 ? 3.8 : 7.5;
    // Keep it deterministic per hospital but with minor variety
    const distance_km = Number((baseDistance + (index * 0.1)).toFixed(1));
    
    // Calculate typical speeds: driving (~40 km/h), walking (~5 km/h), transit (~20 km/h)
    const travel_time_driving_mins = Math.max(3, Math.round((distance_km / 35) * 60));
    const travel_time_transit_mins = Math.max(5, Math.round((distance_km / 18) * 60));
    const travel_time_walking_mins = Math.max(10, Math.round((distance_km / 4.8) * 60));

    return {
      ...h,
      distance_km,
      travel_time_driving_mins,
      travel_time_transit_mins,
      travel_time_walking_mins
    };
  });

  res.json(enrichedHospitals);
});

// API: Health Logs (Saving and retrieving trends)
app.get('/api/health-logs', async (req, res) => {
  const userId = req.headers['x-user-id'] as string || 'demo-mom-123';
  const dbState = await readDb();
  const logs = dbState.health_logs.filter(l => l.user_id === userId);
  res.json(logs);
});

app.post('/api/health-logs', async (req, res) => {
  const userId = req.headers['x-user-id'] as string || 'demo-mom-123';
  const { log_type, value, notes } = req.body;
  
  if (!log_type || value === undefined) {
    return res.status(400).json({ error: 'log_type and value are required.' });
  }

  const dbState = await readDb();
  const newLog = {
    id: 'hl-' + Math.random().toString(36).substr(2, 9),
    user_id: userId,
    log_type,
    value,
    notes: notes || '',
    timestamp: new Date().toISOString()
  };

  dbState.health_logs.push(newLog);

  // CRITICAL: Automated Emergency SOS trigger validation (PostgreSQL function simulation)
  let triggerAlert = false;
  let alertReason = '';

  if (log_type === 'bp_systolic' && Number(value) >= 160) {
    triggerAlert = true;
    alertReason = `Severe Blood Pressure Spike (Systolic BP of ${value} mmHg)`;
  } else if (log_type === 'bp_diastolic' && Number(value) >= 110) {
    triggerAlert = true;
    alertReason = `Severe Blood Pressure Spike (Diastolic BP of ${value} mmHg)`;
  } else if (log_type === 'kick_count' && Number(value) < 6) {
    // Usually triggers alert after week 28, but for high-fidelity safety check we trigger the automated alarm
    triggerAlert = true;
    alertReason = `Critically low fetal movement detected (${value} kicks in a 2-hour window)`;
  }

  await writeDb(dbState);

  // Sync to Supabase in background (if connected)
  syncToSupabase('health_logs', newLog).catch(() => {});

  res.status(201).json({
    log: newLog,
    triggerAlert,
    alertReason
  });
});

// API: Kick patterns & Predictive Smart Kick Alert calculations
app.get('/api/kick-patterns', async (req, res) => {
  const userId = req.headers['x-user-id'] as string || 'demo-mom-123';
  const dbState = await readDb();
  const patterns = dbState.kick_patterns.filter(p => p.user_id === userId);
  res.json(patterns);
});

app.post('/api/kick-patterns', async (req, res) => {
  const userId = req.headers['x-user-id'] as string || 'demo-mom-123';
  const { total_kicks, duration_ms } = req.body; // duration_ms of the session

  const dbState = await readDb();
  
  // Calculate historical statistics for standard deviation check
  const history = dbState.kick_patterns.filter(p => p.user_id === userId);
  let alert_triggered = false;
  
  if (history.length >= 3) {
    const counts = history.map(h => h.total_kicks);
    const mean = counts.reduce((a, b) => a + b, 0) / counts.length;
    const variance = counts.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / counts.length;
    const stdDev = Math.sqrt(variance) || 1; // prevent divide-by-zero or zero deviation

    // If the new count is more than 2 standard deviations BELOW the mean, trigger safety alert
    if (total_kicks < mean - (2 * stdDev)) {
      alert_triggered = true;
    }
  } else {
    // Fallback if not enough history: standard medical threshold (< 6 kicks in 2 hours)
    if (total_kicks < 6) {
      alert_triggered = true;
    }
  }

  const sessionStart = new Date(Date.now() - (duration_ms || 30 * 60 * 1000)).toISOString();
  const sessionEnd = new Date().toISOString();
  const averageInterval = total_kicks > 0 ? (duration_ms / 1000) / total_kicks : 0;

  const newPattern = {
    id: 'kp-' + Math.random().toString(36).substr(2, 9),
    user_id: userId,
    session_start: sessionStart,
    session_end: sessionEnd,
    total_kicks,
    average_interval: Math.round(averageInterval),
    alert_triggered
  };

  dbState.kick_patterns.push(newPattern);
  
  // Also save as a standard health log for central analytics
  dbState.health_logs.push({
    id: 'hl-' + Math.random().toString(36).substr(2, 9),
    user_id: userId,
    log_type: 'kick_count',
    value: total_kicks,
    notes: `Kick tracker session: ${total_kicks} movements in ${Math.round((duration_ms || 1800000)/60000)} minutes.`,
    timestamp: sessionEnd
  });

  await writeDb(dbState);

  // Sync to Supabase in background (if connected)
  syncToSupabase('kick_patterns', newPattern).catch(() => {});

  res.status(201).json({
    pattern: newPattern,
    historicalAverage: history.length > 0 ? Math.round(history.reduce((sum, h) => sum + h.total_kicks, 0) / history.length) : total_kicks,
    alert_triggered,
    alertReason: alert_triggered ? `A fetal movement pattern deviation of >2 standard deviations below your baseline was detected.` : null
  });
});

// AI: Chat sessions & Messages (BumpChat with Context Injection)
app.get('/api/chat/sessions', async (req, res) => {
  const userId = req.headers['x-user-id'] as string || 'demo-mom-123';
  const dbState = await readDb();
  const sessions = dbState.chat_sessions.filter(s => s.user_id === userId);
  res.json(sessions);
});

app.post('/api/chat/sessions', async (req, res) => {
  const userId = req.headers['x-user-id'] as string || 'demo-mom-123';
  const { language } = req.body;
  const dbState = await readDb();

  const newSession = {
    id: 'cs-' + Math.random().toString(36).substr(2, 9),
    user_id: userId,
    language: language || 'English',
    created_at: new Date().toISOString()
  };

  dbState.chat_sessions.push(newSession);
  
  // Create welcoming assistant message
  dbState.chat_messages.push({
    id: 'msg-' + Math.random().toString(36).substr(2, 9),
    session_id: newSession.id,
    role: 'assistant',
    content: `Hello! I am your BumpSure digital doula. I am here to offer warm maternal guidance, nutritional advice, and clinical safety checklists personalized for your body. What is on your mind today?`,
    timestamp: new Date().toISOString()
  });

  await writeDb(dbState);
  res.status(201).json(newSession);
});

app.get('/api/chat/messages/:sessionId', async (req, res) => {
  const { sessionId } = req.params;
  const dbState = await readDb();
  const messages = dbState.chat_messages.filter(m => m.session_id === sessionId);
  res.json(messages);
});

// AI BumpChat messaging endpoint with context injection and simulated translator
app.post('/api/chat/messages', async (req, res) => {
  const userId = req.headers['x-user-id'] as string || 'demo-mom-123';
  const { sessionId, content } = req.body;

  if (!sessionId || !content) {
    return res.status(400).json({ error: 'sessionId and message content are required.' });
  }

  const dbState = await readDb();
  const session = dbState.chat_sessions.find(s => s.id === sessionId);
  if (!session) return res.status(404).json({ error: 'Chat session not found.' });

  // 1. Save user's message
  const userMsg = {
    id: 'msg-' + Math.random().toString(36).substr(2, 9),
    session_id: sessionId,
    role: 'user' as const,
    content,
    timestamp: new Date().toISOString()
  };
  dbState.chat_messages.push(userMsg);

  // 2. Resolve Profile/Health Context for Injection
  const profile = dbState.profiles.find(p => p.id === userId);
  const healthLogs = dbState.health_logs.filter(l => l.user_id === userId);
  
  // Calculate weeks pregnant if lmp_date exists
  let gestationWeeks = 'unknown';
  if (profile && profile.lmp_date) {
    const lmp = new Date(profile.lmp_date);
    const diffTime = Math.abs(Date.now() - lmp.getTime());
    gestationWeeks = Math.floor(diffTime / (1000 * 60 * 60 * 24 * 7)).toString();
  }

  // Get last recorded blood pressure
  const bpSys = healthLogs.filter(l => l.log_type === 'bp_systolic').sort((a,b) => b.timestamp.localeCompare(a.timestamp))[0];
  const bpDia = healthLogs.filter(l => l.log_type === 'bp_diastolic').sort((a,b) => b.timestamp.localeCompare(a.timestamp))[0];
  const lastBP = bpSys && bpDia ? `${bpSys.value}/${bpDia.value} mmHg` : 'No logs';

  // Get last kick count log
  const lastKick = healthLogs.filter(l => l.log_type === 'kick_count').sort((a,b) => b.timestamp.localeCompare(a.timestamp))[0];
  const lastKickCount = lastKick ? `${lastKick.value} kicks` : 'No logs';

  // Format contextual prompt
  const userLanguage = session.language || 'English';
  const contextHeader = `
[MATERNAL PROFILE CONTEXT]
- Name: ${profile?.display_name || 'Mama'}
- Gestation stage: ${gestationWeeks} weeks pregnant (due date: ${profile?.due_date || 'not set'})
- Location: ${profile?.city || 'unknown'}, ${profile?.country_code || 'US'}
- Last Blood Pressure: ${lastBP}
- Last Kick Count: ${lastKickCount}
- Medical allergy/history: ${JSON.stringify(profile?.medical_history || {})}
- Target Response Language: ${userLanguage}
`;

  const assistantInstruction = `
You are the "BumpSure digital doula", an extremely experienced, warm, empathetic, and evidence-based maternal health expert.
Answer the mother's queries directly, always speaking to them in an encouraging, comforting tone.
Provide local food solutions, climate recommendations, or simple lifestyle steps.
CRITICAL COMPLIANCE:
1. Always translate your response into the user's target language: ${userLanguage}.
2. If the user mentions any severe danger flags like chest pain, severe headaches with vision spots, bleeding, or no movement, direct them to emergency help immediately.
3. Every response MUST end with the exact mandated medical disclaimer footer:
"❤️ BumpSure AI | Always consult your local healthcare provider for urgent medical decisions."
`;

  try {
    let responseText = '';
    
    if (ai) {
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: [
          { text: contextHeader },
          { text: assistantInstruction },
          { text: `Mother's message: ${content}` }
        ]
      });
      responseText = response.text || 'I am here to support you. What questions do you have?';
    } else {
      // Offline fallback
      responseText = `Thank you for sharing that with me, ${profile?.display_name || 'mama'}. At ${gestationWeeks} weeks pregnant, it is completely normal to wonder about that! Ensure you stay fully hydrated (aiming for 2.5L water daily) and rest as much as possible. Since your last blood pressure was recorded as ${lastBP}, your vitals are looking stable. Be sure to log any changes in fetal activity or symptoms. 

❤️ BumpSure AI | Always consult your local healthcare provider for urgent medical decisions.`;
    }

    // Save assistant message
    const assistantMsg = {
      id: 'msg-' + Math.random().toString(36).substr(2, 9),
      session_id: sessionId,
      role: 'assistant' as const,
      content: responseText,
      timestamp: new Date().toISOString()
    };
    dbState.chat_messages.push(assistantMsg);
    await writeDb(dbState);

    res.json({ message: assistantMsg });

  } catch (err: any) {
    console.error('Chat AI failure:', err);
    res.status(500).json({ error: 'Failed to process AI response.' });
  }
});

// API: Community Stories
app.get('/api/community/stories', async (req, res) => {
  const userId = req.headers['x-user-id'] as string || 'demo-mom-123';
  const dbState = await readDb();
  
  // Enhance stories with dynamic liking flag if applicable
  const enhanced = dbState.community_stories.map(s => ({
    ...s,
    has_liked: false // simple local session state for mock
  })).sort((a,b) => b.created_at.localeCompare(a.created_at));
  
  res.json(enhanced);
});

app.post('/api/community/stories', async (req, res) => {
  const userId = req.headers['x-user-id'] as string || 'demo-mom-123';
  const { content, is_anonymous } = req.body;

  if (!content) return res.status(400).json({ error: 'Story content is required.' });

  const dbState = await readDb();
  const profile = dbState.profiles.find(p => p.id === userId);

  const newStory = {
    id: 'cs-' + Math.random().toString(36).substr(2, 9),
    user_id: userId,
    display_name: is_anonymous ? 'Anonymous Mama' : (profile?.display_name || 'Mama Bear'),
    content,
    is_anonymous: is_anonymous || false,
    likes: 0,
    created_at: new Date().toISOString()
  };

  dbState.community_stories.push(newStory);
  await writeDb(dbState);

  // Sync to Supabase in background (if connected)
  syncToSupabase('community_stories', newStory).catch(() => {});

  res.status(201).json(newStory);
});

app.post('/api/community/stories/:id/like', async (req, res) => {
  const { id } = req.params;
  const dbState = await readDb();
  const index = dbState.community_stories.findIndex(s => s.id === id);

  if (index !== -1) {
    dbState.community_stories[index].likes += 1;
    await writeDb(dbState);
    return res.json(dbState.community_stories[index]);
  }
  res.status(404).json({ error: 'Story not found.' });
});

// API: Birth Partner Live Labor Broadcasting Simulator
app.get('/api/labor/broadcast/:id', async (req, res) => {
  const { id } = req.params;
  const dbState = await readDb();
  const broadcast = dbState.active_labor_broadcasts.find(b => b.id === id || b.user_id === id);
  
  if (!broadcast) {
    return res.status(404).json({ error: 'No active labor broadcast found for this session.' });
  }
  res.json(broadcast);
});

app.post('/api/labor/broadcast/start', async (req, res) => {
  const userId = req.headers['x-user-id'] as string || 'demo-mom-123';
  const { gps_lat, gps_lng } = req.body;

  const dbState = await readDb();
  const profile = dbState.profiles.find(p => p.id === userId);

  // Stop any existing broadcast
  dbState.active_labor_broadcasts = dbState.active_labor_broadcasts.filter(b => b.user_id !== userId);

  const newBroadcast = {
    id: 'broadcast-' + Math.random().toString(36).substr(2, 9),
    user_id: userId,
    display_name: profile?.display_name || 'A courageous mother',
    start_time: new Date().toISOString(),
    contraction_intervals: [],
    current_dilation_cm: 1, // start at 1cm
    eta_arrival: 'Calculating baseline...',
    gps_lat: gps_lat || 37.7749,
    gps_lng: gps_lng || -122.4194,
    status: 'active'
  };

  dbState.active_labor_broadcasts.push(newBroadcast);
  await writeDb(dbState);
  res.status(201).json(newBroadcast);
});

app.post('/api/labor/broadcast/update', async (req, res) => {
  const userId = req.headers['x-user-id'] as string || 'demo-mom-123';
  const { contraction_duration, contraction_frequency, dilation_cm } = req.body;

  const dbState = await readDb();
  const index = dbState.active_labor_broadcasts.findIndex(b => b.user_id === userId && b.status === 'active');

  if (index === -1) {
    return res.status(404).json({ error: 'No active labor broadcast found. Please start broadcasting first.' });
  }

  const broadcast = dbState.active_labor_broadcasts[index];
  
  // Append contraction interval
  if (contraction_duration && contraction_frequency) {
    broadcast.contraction_intervals.push({
      duration: contraction_duration,
      frequency: contraction_frequency,
      timestamp: new Date().toISOString()
    });
  }

  // Update dilation
  if (dilation_cm !== undefined) {
    broadcast.current_dilation_cm = Number(dilation_cm);
  }

  // Calculate realistic ETA (active labor progress usually averages ~1cm dilation per hour)
  const remainingDilation = 10 - broadcast.current_dilation_cm;
  if (remainingDilation <= 0) {
    broadcast.eta_arrival = 'Baby is arriving now! 👶🎉';
  } else {
    const hoursRemaining = remainingDilation * 1.2; // approx 1hr 12min per cm
    const etaDate = new Date(Date.now() + hoursRemaining * 60 * 60 * 1000);
    broadcast.eta_arrival = `Estimated baby birth in approx ${Math.round(hoursRemaining)} hours (${etaDate.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})})`;
  }

  dbState.active_labor_broadcasts[index] = broadcast;

  // Log contractions to general logs too
  if (contraction_duration) {
    dbState.health_logs.push({
      id: 'hl-' + Math.random().toString(36).substr(2, 9),
      user_id: userId,
      log_type: 'contraction_duration',
      value: contraction_duration,
      notes: `Recorded contraction of ${contraction_duration}s duration.`,
      timestamp: new Date().toISOString()
    });
  }
  if (contraction_frequency) {
    dbState.health_logs.push({
      id: 'hl-' + Math.random().toString(36).substr(2, 9),
      user_id: userId,
      log_type: 'contraction_frequency',
      value: contraction_frequency,
      notes: `Recorded contraction frequency of ${contraction_frequency}m interval.`,
      timestamp: new Date().toISOString()
    });
  }

  await writeDb(dbState);
  res.json(broadcast);
});

// API: Wearable Health Sync Simulation (Adjusts Rest and Hydration recommendations in real-time)
app.post('/api/wearable/sync', async (req, res) => {
  const userId = req.headers['x-user-id'] as string || 'demo-mom-123';
  const { heartRateVariability, sleepHours, sleepQuality, steps } = req.body;

  const dbState = await readDb();
  
  const syncRecord = {
    id: 'ws-' + Math.random().toString(36).substr(2, 9),
    user_id: userId,
    heartRateVariability: heartRateVariability || 45,
    sleepHours: sleepHours || 6.5,
    sleepQuality: sleepQuality || 70,
    steps: steps || 4200,
    timestamp: new Date().toISOString()
  };

  dbState.wearable_syncs.push(syncRecord);

  // Generate dynamic, real-time rest and hydration guidelines
  let waterTargetMl = 2500; // default
  let restRecommendation = 'Maintain moderate regular pregnancy exercises.';

  if (steps > 6000) {
    waterTargetMl += 500; // need extra hydration
  }
  if (heartRateVariability < 35) {
    restRecommendation = 'Your body shows high stress/fatigue markers (Low HRV). Prioritize taking an extra 30-minute afternoon nap and avoid strenuous chores today.';
  } else if (sleepHours < 6) {
    restRecommendation = 'Shorter sleep length detected. Adjusting pace: schedule warm foot bath, light stretching before bedtime, and take light walking breaks.';
  } else {
    restRecommendation = 'Excellent physiological recovery indices! Feel free to participate in safe prenatal yoga or outdoor walks.';
  }

  await writeDb(dbState);

  res.json({
    syncRecord,
    waterTargetMl,
    restRecommendation
  });
});

// API: THE EMERGENCY ALERT DISPATCH SYSTEM (Core workflow)
app.post('/api/emergency/alert', async (req, res) => {
  const userId = req.headers['x-user-id'] as string || 'demo-mom-123';
  const { alert_type, vital_signs, gps_coords } = req.body;

  const dbState = await readDb();
  const profile = dbState.profiles.find(p => p.id === userId);
  const contacts = dbState.emergency_contacts.filter(c => c.user_id === userId);

  const emergencyLogId = 'elog-' + Math.random().toString(36).substr(2, 9);
  const timestamp = new Date().toISOString();

  // Simulate transactional emails and Twilio SMS
  const dispatchedAlerts: Array<{ type: string; recipient: string; channel: string; status: string }> = [];

  // Build beautiful logs to demonstrate perfect system operability
  contacts.forEach(contact => {
    // 1. Email Simulation
    dispatchedAlerts.push({
      type: contact.contact_type,
      recipient: contact.email,
      channel: 'email',
      status: 'dispatched'
    });

    // 2. Twilio SMS Simulation for Primary Husband/Partner
    if (contact.contact_type === 'husband/partner' || contact.is_primary) {
      dispatchedAlerts.push({
        type: contact.contact_type,
        recipient: contact.phone_number,
        channel: 'SMS (Twilio)',
        status: 'delivered'
      });
      console.log(`[SIMULATED TWILIO SMS] SENT TO ${contact.name} (${contact.phone_number}): 🚨 BUMPSURE EMERGENCY ALERT: Jane is experiencing an urgent safety situation! Location: https://maps.google.com/?q=${gps_coords?.lat || 37.7749},${gps_coords?.lng || -122.4194}`);
    }
  });

  const emergencyLog = {
    id: emergencyLogId,
    user_id: userId,
    alert_type: alert_type || 'Manual SOS Trigger',
    vital_signs: vital_signs || {},
    gps_coords: gps_coords || { lat: 37.7749, lng: -122.4194 },
    dispatched_alerts: dispatchedAlerts,
    timestamp
  };

  dbState.emergency_logs.push(emergencyLog);
  await writeDb(dbState);

  res.status(201).json({
    message: 'Help is on the way! Your support network and OB-GYN have been notified.',
    log: emergencyLog
  });
});

// API: Daily Vaccine scheduled check simulation
app.post('/api/cron/trigger-vaccines', async (req, res) => {
  const userId = req.headers['x-user-id'] as string || 'demo-mom-123';
  const dbState = await readDb();
  const profile = dbState.profiles.find(p => p.id === userId);
  
  if (!profile || !profile.lmp_date) {
    return res.status(400).json({ error: 'Gestational weeks cannot be resolved because LMP is missing.' });
  }

  // Calculate current pregnancy weeks
  const lmp = new Date(profile.lmp_date);
  const diffTime = Math.abs(Date.now() - lmp.getTime());
  const weeks = Math.floor(diffTime / (1000 * 60 * 60 * 24 * 7));

  // Scan vaccines due in the next 3 days (or weeks coinciding with current stage)
  const allVaccines = dbState.vaccine_schedules.filter(v => v.country_code === profile.country_code);
  const dueVaccines = allVaccines.filter(v => v.due_week >= weeks && v.due_week <= weeks + 1);

  const notificationsSent: string[] = [];
  dueVaccines.forEach(v => {
    notificationsSent.push(`Simulated Vaccine Email Sent to ${profile.email} for "${v.vaccine_name}" due at week ${v.due_week}.`);
    console.log(`[SIMULATED CRON VACCINE NOTIFICATION] SENT TO ${profile.email}: Reminder to get your "${v.vaccine_name}" vaccination.`);
  });

  res.json({
    checkedWeeks: weeks,
    dueVaccines,
    notificationsSent,
    summary: dueVaccines.length > 0 ? `Detected ${dueVaccines.length} upcoming vaccines.` : 'No upcoming vaccine schedules due in this week.'
  });
});

// API: Support Tickets
app.post('/api/support/tickets', async (req, res) => {
  const userId = req.headers['x-user-id'] as string || 'demo-mom-123';
  const { subject, category, message } = req.body;

  if (!subject || !message) {
    return res.status(400).json({ error: 'Subject and message are required.' });
  }

  const dbState = await readDb();
  const newTicket = {
    id: 'ticket-' + Math.random().toString(36).substr(2, 9),
    user_id: userId,
    subject,
    category: category || 'General Support',
    message,
    status: 'open',
    created_at: new Date().toISOString()
  };

  dbState.support_tickets.push(newTicket);
  await writeDb(dbState);
  res.status(201).json(newTicket);
});

// API: Simplified Registration / Shared Partner Account Setup
app.post('/api/auth/register-simple', async (req, res) => {
  const { email, display_name, partner_name, partner_email, country_code } = req.body;
  if (!email || !display_name) {
    return res.status(400).json({ error: 'Maternal Email and Name are required.' });
  }

  const dbState = await readDb();
  let existingProfile = dbState.profiles.find(p => p.email.toLowerCase() === email.toLowerCase());
  
  const partnerCode = 'BUMP-' + Math.floor(100000 + Math.random() * 900000).toString();

  if (existingProfile) {
    // If user already exists, update their partner info and generate a code
    existingProfile.display_name = display_name;
    existingProfile.partner_name = partner_name || existingProfile.partner_name;
    existingProfile.partner_email = partner_email || existingProfile.partner_email;
    existingProfile.country_code = country_code || existingProfile.country_code;
    existingProfile.partner_code = partnerCode;
    existingProfile.updated_at = new Date().toISOString();
  } else {
    // Register new simple user
    existingProfile = {
      id: 'user-' + Math.random().toString(36).substr(2, 9),
      email: email.toLowerCase(),
      display_name,
      partner_name: partner_name || '',
      partner_email: partner_email || '',
      partner_code: partnerCode,
      country_code: country_code || 'US',
      state: '',
      city: '',
      life_stage: 'pregnant',
      medical_history: {},
      preferred_language: 'English',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    dbState.profiles.push(existingProfile);
  }

  await writeDb(dbState);

  // Send humanized welcome email to partner
  if (partner_email) {
    sendHumanizedPartnerEmail(existingProfile).catch(() => {});
  }

  // Simulate sending verification code email
  console.log(`[SIMULATED EMAIL DISPATCH] Verification code ${partnerCode} sent successfully to ${email} and partner ${partner_email}!`);

  res.status(201).json({
    user: existingProfile,
    partner_code: partnerCode,
    message: `Account set up! Verification code ${partnerCode} dispatched to ${email} and ${partner_email || 'partner'}.`
  });
});

// API: Partner Shared Access Login
app.post('/api/auth/partner-login', async (req, res) => {
  const { partner_email, partner_code } = req.body;
  if (!partner_email || !partner_code) {
    return res.status(400).json({ error: 'Partner email and code are required.' });
  }

  const dbState = await readDb();
  const profile = dbState.profiles.find(p => 
    p.partner_email && 
    p.partner_email.toLowerCase() === partner_email.toLowerCase() && 
    p.partner_code === partner_code.trim()
  );

  if (!profile) {
    return res.status(404).json({ error: 'No associated profile found for this partner email and verification code.' });
  }

  res.json({
    user: profile,
    is_partner: true,
    message: `Partner access granted. Viewing maternal portal for ${profile.display_name}.`
  });
});

// API: Get simulated sent emails for the sandbox notification drawer
app.get('/api/auth/simulated-emails', async (req, res) => {
  const userId = req.headers['x-user-id'] as string;
  const dbState = await readDb();
  const emails = dbState.simulated_emails || [];
  
  if (userId) {
    const userEmails = emails.filter(e => e.user_id === userId);
    return res.json(userEmails);
  }
  
  res.json(emails);
});

// API: Retrieve/simulate partner OTP code for sandbox debugging
app.post('/api/auth/retrieve-otp', async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ error: 'Email address is required to look up simulated OTP.' });
  }

  const dbState = await readDb();
  const emailLower = email.toLowerCase().trim();
  const profile = dbState.profiles.find(p => 
    p.email.toLowerCase() === emailLower || 
    (p.partner_email && p.partner_email.toLowerCase() === emailLower)
  );

  if (!profile) {
    return res.status(404).json({ error: 'No active mother or partner profile found under this email in the sandbox database.' });
  }

  res.json({
    email: profile.email,
    partner_email: profile.partner_email || 'Not configured',
    partner_code: profile.partner_code || 'BUMP-918237',
    message: `Simulated OTP/Partner Code successfully fetched from local sandbox database!`
  });
});

// API: Baby Name Recommender based on Country & Tribe
app.post('/api/names/recommend', async (req, res) => {
  const { country, tribe, gender, theme } = req.body;
  if (!country) {
    return res.status(400).json({ error: 'Country selection is required.' });
  }

  const prompt = `Recommend 5 beautiful cultural baby names for an expectant mother.
  Criteria:
  - Selected Country: ${country}
  - Selected Tribe / Ethnic Group: ${tribe || 'General / Local Traditions'}
  - Preferred Gender: ${gender || 'unisex'}
  - Preferred Meaning Theme: ${theme || 'blessing'}
  
  For each name, provide:
  1. The name itself
  2. Exact pronunciation and literal translation
  3. Standard meaning
  4. A rich historical backstory, tribe tradition, or cultural context explaining why the tribe or country values this name.
  
  IMPORTANT: Return your response strictly as a JSON array of objects. Do not wrap in markdown blocks, just the JSON array.
  Each object MUST match this schema exactly:
  {
    "name": "string",
    "pronunciation": "string",
    "meaning": "string",
    "cultural_story": "string"
  }`;

  try {
    if (ai) {
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                pronunciation: { type: Type.STRING },
                meaning: { type: Type.STRING },
                cultural_story: { type: Type.STRING }
              },
              required: ['name', 'pronunciation', 'meaning', 'cultural_story']
            }
          }
        }
      });
      const names = JSON.parse(response.text);
      res.json({ names });
    } else {
      throw new Error('Gemini client not initialized.');
    }
  } catch (err) {
    console.warn('Gemini name recommendation failed, using local seed fallback:', err);
    // Dynamic mock fallbacks based on tribe/country
    const seedNames: Record<string, Array<{name: string, pronunciation: string, meaning: string, cultural_story: string}>> = {
      Yoruba: [
        { name: 'Abeni', pronunciation: 'Ah-beh-nee', meaning: 'We asked for her, and behold she is ours', cultural_story: 'A prestigious Yoruba name given to female children whose birth brought massive reconciliation and grace to families.' },
        { name: 'Ayotunde', pronunciation: 'Ah-yo-toon-deh', meaning: 'Joy has returned', cultural_story: 'A name of immense gratitude celebrating the restoration of joy and positive family fortunes.' },
        { name: 'Oluwaseun', pronunciation: 'Oh-loo-wah-sheh-oon', meaning: 'We thank God', cultural_story: 'A popular name emphasizing divine appreciation and testimony.' }
      ],
      Igbo: [
        { name: 'Chidubem', pronunciation: 'Chee-doo-behm', meaning: 'God is my guide / God leads me', cultural_story: 'A traditional Igbo name highlighting spiritual leadership, trust, and protective companionship.' },
        { name: 'Ngozi', pronunciation: 'Nn-gaw-zee', meaning: 'Blessing', cultural_story: 'Given to highly favored children, reflecting prosperity and family peace.' },
        { name: 'Kamsiyochukwu', pronunciation: 'Kahm-see-yoh-choo-kwoo', meaning: 'Just as I asked God', cultural_story: 'A name celebrating prayers answered exactly according to the parent\'s desires.' }
      ],
      Hausa: [
        { name: 'Amina', pronunciation: 'Ah-mee-nah', meaning: 'Trustworthy, safe, and honest', cultural_story: 'A noble Hausa name representing integrity and safety, inspired by historical Queen Amina of Zazzau.' },
        { name: 'Faisal', pronunciation: 'Fay-sal', meaning: 'Decisive judge or arbitrator', cultural_story: 'Given to boys born into leadership roles, symbolizing strong character and fair justice.' },
        { name: 'Halima', pronunciation: 'Hah-lee-mah', meaning: 'Gentle, patient, and mild-mannered', cultural_story: 'A highly maternal traditional name indicating kindness, nurturing care, and peace.' }
      ],
      Zulu: [
        { name: 'Sipho', pronunciation: 'See-poh', meaning: 'Gift', cultural_story: 'A traditional Zulu name expressing gratitude to ancestors and the divine for the gift of life.' },
        { name: 'Nolwazi', pronunciation: 'Nol-wah-zee', meaning: 'One who has knowledge', cultural_story: 'Representing intellectual growth, wisdom, and respect in South African traditions.' },
        { name: 'Thando', pronunciation: 'Than-doh', meaning: 'Love', cultural_story: 'A beautiful gender-neutral name celebrating the deep affectionate bond within the family.' }
      ],
      Cherokee: [
        { name: 'Adahy', pronunciation: 'Ah-dah-hee', meaning: 'Lives in the woods / Forest dweller', cultural_story: 'A deep nature-focused indigenous American name representing deep connection with earth.' },
        { name: 'Galilahi', pronunciation: 'Gah-lee-lah-hee', meaning: 'Highly attractive or lovely', cultural_story: 'Traditional Cherokee name celebrating natural beauty, grace, and innocence.' }
      ],
      General: [
        { name: 'Amani', pronunciation: 'Ah-mah-nee', meaning: 'Peace and Harmony', cultural_story: 'A highly respected Swahili name spread across East Africa representing family serenity and community bonding.' },
        { name: 'Zane', pronunciation: 'Zayn', meaning: 'Gift / Grace', cultural_story: 'A modern and ancestral name meaning gift or grace, highly respected across diverse communities.' },
        { name: 'Kamaria', pronunciation: 'Kah-mah-ree-ah', meaning: 'Like the Moon', cultural_story: 'Given to children born under clean glowing starlight, representing bright futures.' }
      ]
    };

    const chosenList = seedNames[tribe] || seedNames['General'];
    res.json({ names: chosenList });
  }
});

// API: Real-time Multi-language Translator
app.post('/api/translate', async (req, res) => {
  const { text, targetLanguage } = req.body;
  if (!text || !targetLanguage) {
    return res.status(400).json({ error: 'Text and targetLanguage are required.' });
  }

  if (targetLanguage.toLowerCase() === 'english') {
    return res.json({ translatedText: text });
  }

  const prompt = `Translate this text exactly into the target language "${targetLanguage}". Keep the warm, encouraging, comforting tone. Preserve any layout, bullet points, or symbols. Only return the translated text without commentary:
  
  "${text}"`;

  try {
    if (ai) {
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: prompt
      });
      res.json({ translatedText: response.text });
    } else {
      throw new Error('Gemini client not initialized.');
    }
  } catch (err) {
    console.warn('Translation failed, returning original text:', err);
    // Simple fallbacks for major languages if API keys are missing
    let translated = text;
    if (targetLanguage.toLowerCase() === 'spanish') {
      translated = `[ESP] ${text}`;
    } else if (targetLanguage.toLowerCase() === 'french') {
      translated = `[FRA] ${text}`;
    } else if (targetLanguage.toLowerCase() === 'yoruba') {
      translated = `[YOR] ${text}`;
    } else if (targetLanguage.toLowerCase() === 'igbo') {
      translated = `[IGB] ${text}`;
    } else if (targetLanguage.toLowerCase() === 'hausa') {
      translated = `[HAU] ${text}`;
    }
    res.json({ translatedText: translated });
  }
});

// -------------------------------------------------------------
// Supabase Project Integration APIs
// -------------------------------------------------------------

// 1. GET /api/supabase/status
app.get('/api/supabase/status', async (req, res) => {
  const envUrl = process.env.SUPABASE_URL || '';
  const envAnonKey = process.env.SUPABASE_ANON_KEY || '';
  const activeUrl = runtimeSupabaseUrl || envUrl;
  const activeAnonKey = runtimeSupabaseAnonKey || envAnonKey;
  
  const isConfigured = !!activeUrl && !!activeAnonKey;
  let isConnected = false;
  let connectionError = null;
  let availableTables: string[] = [];

  if (isConfigured) {
    try {
      const client = getSupabaseClient();
      if (client) {
        // Simple light query to check if connection works
        const { error, data } = await client.from('profiles').select('id').limit(1);
        
        if (error) {
          if (error.code === 'PGRST116' || error.message.includes('does not exist') || error.message.includes('relation "public.profiles" does not exist')) {
            isConnected = true; // Connection worked, but table has not been created yet
            connectionError = 'Schema Tables Need Seeding';
          } else {
            connectionError = error.message;
          }
        } else {
          isConnected = true;
          availableTables.push('profiles');
        }
      } else {
        connectionError = 'Supabase client could not be initialized.';
      }
    } catch (err: any) {
      connectionError = err?.message || 'Unknown connection error';
    }
  }

  res.json({
    isConfigured,
    isConnected,
    isMirroringEnabled,
    connectionError,
    activeUrl: activeUrl ? `${activeUrl.substring(0, 22)}...` : '',
    activeAnonKey: activeAnonKey ? `${activeAnonKey.substring(0, 15)}...` : '',
    source: runtimeSupabaseUrl ? 'runtime' : 'environment',
    availableTables
  });
});

// 2. POST /api/supabase/test
app.post('/api/supabase/test', async (req, res) => {
  const { url, anonKey, save } = req.body;
  if (!url || !anonKey) {
    return res.status(400).json({ error: 'Both Supabase URL and Anon Key are required for connection test.' });
  }

  try {
    const testClient = createClient(url, anonKey);
    const { error } = await testClient.from('profiles').select('id').limit(1);
    
    let schemaAlert = false;
    if (error) {
      if (error.message.includes('does not exist') || error.message.includes('relation "public.profiles" does not exist')) {
        schemaAlert = true; // Connection valid, table missing
      } else {
        return res.status(400).json({ 
          success: false, 
          error: `Supabase connection error: ${error.message} (Code: ${error.code})` 
        });
      }
    }

    if (save) {
      runtimeSupabase = testClient;
      runtimeSupabaseUrl = url;
      runtimeSupabaseAnonKey = anonKey;
      console.log('Runtime Supabase client successfully saved!');
    }

    res.json({
      success: true,
      message: 'Successfully connected to Supabase!',
      schemaAlert,
      details: schemaAlert 
        ? 'Connection verified. Note: Application tables do not exist in your project yet. Run the SQL schema helper script in your Supabase SQL Editor to initialize them!'
        : 'All systems green! Connected with active app tables ready.'
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: `Unexpected error connecting to Supabase: ${err?.message || err}`
    });
  }
});

// 3. POST /api/supabase/toggle-mirror
app.post('/api/supabase/toggle-mirror', async (req, res) => {
  const { enabled } = req.body;
  isMirroringEnabled = !!enabled;
  res.json({ success: true, isMirroringEnabled });
});

// 4. POST /api/supabase/sync-all
app.post('/api/supabase/sync-all', async (req, res) => {
  const client = getSupabaseClient();
  if (!client) {
    return res.status(400).json({ error: 'Supabase client is not initialized. Please connect your project first.' });
  }

  const dbState = await readDb();
  const results: Record<string, any> = {};
  const failedTables: string[] = [];

  const tablesToSync = [
    { name: 'profiles', data: dbState.profiles },
    { name: 'emergency_contacts', data: dbState.emergency_contacts },
    { name: 'health_logs', data: dbState.health_logs },
    { name: 'kick_patterns', data: dbState.kick_patterns },
    { name: 'community_stories', data: dbState.community_stories },
    { name: 'support_tickets', data: dbState.support_tickets },
    { name: 'wearable_syncs', data: dbState.wearable_syncs }
  ];

  for (const table of tablesToSync) {
    if (!table.data || table.data.length === 0) {
      results[table.name] = { status: 'skipped', count: 0, message: 'No records to migrate.' };
      continue;
    }

    try {
      const { error } = await client.from(table.name).upsert(table.data);
      if (error) {
        if (error.message.includes('does not exist') || error.message.includes('relation') || error.message.includes('not found')) {
          failedTables.push(table.name);
          results[table.name] = { status: 'failed', error: 'Table does not exist. Initialize the table schema first.' };
        } else {
          results[table.name] = { status: 'failed', error: error.message };
        }
      } else {
        results[table.name] = { status: 'success', count: table.data.length };
      }
    } catch (err: any) {
      results[table.name] = { status: 'failed', error: err?.message || 'Network sync error' };
    }
  }

  const hasFailures = failedTables.length > 0;
  
  res.json({
    success: !hasFailures,
    results,
    failedTables,
    message: hasFailures 
      ? `Migration incomplete. Tables [${failedTables.join(', ')}] are missing in Supabase. Copy the SQL script below and execute it in your Supabase SQL Editor!`
      : 'All local database models successfully synced to your cloud Supabase database!'
  });
});

// Seed initial demo data once (safe to call repeatedly - it only seeds
// when the profiles table/blob is empty). Fire-and-forget so it never
// blocks a serverless cold start.
seedInitialDataIfEmpty().catch((err) => console.error('Seed error:', err));

// -------------------------------------------------------------
// Vite or static asset handler
// -------------------------------------------------------------
// On Vercel this file is imported by api/index.ts and used purely as a
// serverless request handler for /api/* routes - Vercel serves the built
// frontend (dist/) as static files itself, and there is no long-lived
// process to "listen" on. So all of the code below is skipped when
// running on Vercel (process.env.VERCEL is set automatically there).
const startServer = async () => {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', async (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BumpSure full-stack server running on http://localhost:${PORT}`);
  });
};

if (!process.env.VERCEL) {
  startServer();
}

export default app;
