/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Life Stages
export type LifeStage = 'ttc' | 'pregnant' | 'postpartum';

// Profiles table schema
export interface Profile {
  id: string;
  email: string;
  display_name: string;
  country_code: string;
  state: string;
  city: string;
  life_stage: LifeStage;
  lmp_date?: string; // Last menstrual period (YYYY-MM-DD)
  due_date?: string; // Estimated due date (YYYY-MM-DD)
  baby_dob?: string; // Baby Date of Birth (YYYY-MM-DD)
  partner_name?: string;
  partner_email?: string;
  doctor_email?: string;
  medical_history: Record<string, any>;
  preferred_language: string;
  created_at: string;
  updated_at: string;
}

// Emergency Contacts
export interface EmergencyContact {
  id: string;
  user_id: string;
  contact_type: 'husband/partner' | 'doctor' | 'mother' | 'other';
  name: string;
  email: string;
  phone_number: string;
  is_primary: boolean;
}

// Countries
export interface Country {
  code: string;
  name: string;
  states: string[];
  emergency_ambulance_number: string;
  default_vaccine_schedule_id: string;
}

// Vaccine Schedules
export interface VaccineSchedule {
  id: string;
  country_code: string;
  vaccine_name: string;
  due_week: number; // week of pregnancy or week of baby's life
  description: string;
  disease_prevented: string;
}

// Hospitals
export interface Hospital {
  id: string;
  place_id?: string;
  name: string;
  lat: number;
  lng: number;
  address: string;
  phone: string;
  website?: string;
  rating?: number;
  country_code: string;
  services_offered: string[];
}

// Local Foods
export interface LocalFood {
  id: string;
  name: string;
  local_names: Record<string, string>; // e.g., {"NG": "Ugu", "IN": "Methi"}
  trimester_safe: number[]; // e.g. [1, 2, 3] trimesters where it's safe
  nutritional_benefits: string;
  country_code: string;
  seasonal_availability: string;
}

// Health Logs
export interface HealthLog {
  id: string;
  user_id: string;
  log_type: 'weight' | 'bp_systolic' | 'bp_diastolic' | 'kick_count' | 'contraction_duration' | 'contraction_frequency' | 'mood_score' | 'water_ml';
  value: number | Record<string, any>;
  notes?: string;
  timestamp: string;
}

// Kick Patterns
export interface KickPattern {
  id: string;
  user_id: string;
  session_start: string;
  session_end: string;
  total_kicks: number;
  average_interval: number; // in seconds
  alert_triggered: boolean;
}

// Chat Session
export interface ChatSession {
  id: string;
  user_id: string;
  language: string;
  context_summary?: Record<string, any>;
  created_at: string;
}

// Chat Message
export interface ChatMessage {
  id: string;
  session_id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

// Community Story
export interface CommunityStory {
  id: string;
  user_id: string;
  display_name: string; // resolved from profiles
  content: string;
  is_anonymous: boolean;
  likes: number;
  created_at: string;
  has_liked?: boolean;
}

// Partner Share Tokens
export interface PartnerShareToken {
  id: string;
  user_id: string;
  unique_token: string;
  expires_at: string;
  permissions: Record<string, boolean>;
}

// Support Ticket
export interface SupportTicket {
  id: string;
  user_id: string;
  subject: string;
  category: string;
  message: string;
  status: 'open' | 'resolved';
  created_at: string;
}

// Wearable sync simulation data
export interface WearableData {
  heartRateVariability: number; // ms
  sleepHours: number;
  sleepQuality: number; // percentage
  steps: number;
  timestamp: string;
}

// Dilation Tracking / Labor broadcast simulation data
export interface LaborBroadcast {
  id: string;
  user_id: string;
  display_name: string;
  start_time: string;
  contraction_intervals: Array<{ duration: number; frequency: number; timestamp: string }>;
  current_dilation_cm: number;
  eta_arrival: string; // ETA string
  gps_lat: number;
  gps_lng: number;
  status: 'active' | 'completed';
}
