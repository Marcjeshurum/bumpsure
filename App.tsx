/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  Heart, AlertTriangle, User, Calendar, MapPin, ShieldAlert, CheckCircle, 
  BookOpen, Plus, Sparkles, Send, Droplets, Info, Star, Compass, HelpCircle, 
  Users, Activity, ClipboardList, RefreshCw, Volume2, ShieldCheck, ListTodo, 
  Navigation, Check, Sun, Moon, Phone, Mail, Award, AlertCircle,
  Play, Pause, Languages, Search, Baby, ArrowRight, Clock, Video
} from 'lucide-react';
import SupabaseConnection from './components/SupabaseConnection';

interface Profile {
  id: string;
  email: string;
  display_name: string;
  country_code: string;
  state: string;
  city: string;
  life_stage: 'ttc' | 'pregnant' | 'postpartum';
  lmp_date?: string;
  due_date?: string;
  partner_name?: string;
  partner_email?: string;
  partner_code?: string;
  doctor_email?: string;
  preferred_language: string;
  medical_history: Record<string, any>;
}

// Dynamic regional indicator flag emoji converter
const getFlagEmoji = (countryCode: string) => {
  if (!countryCode) return '🏳️';
  const codePoints = countryCode
    .toUpperCase()
    .split('')
    .map(char => 127397 + char.charCodeAt(0));
  try {
    return String.fromCodePoint(...codePoints);
  } catch (e) {
    return '🏳️';
  }
};

export default function App() {
  // Theme state
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'light';
  });

  // Core Auth & Profile state
  const [user, setUser] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [userId, setUserId] = useState('demo-mom-123'); // Default seeded user
  
  // Navigation & UI state
  const [activeTab, setActiveTab] = useState<'home' | 'timeline' | 'chat' | 'tools' | 'more'>('home');
  const [activeTool, setActiveTool] = useState<string | null>(null);
  
  // App data lists
  const [healthLogs, setHealthLogs] = useState<any[]>([]);
  const [emergencyContacts, setEmergencyContacts] = useState<any[]>([]);
  const [vaccines, setVaccines] = useState<any[]>([]);
  const [localFoods, setLocalFoods] = useState<any[]>([]);
  const [hospitals, setHospitals] = useState<any[]>([]);
  const [stories, setStories] = useState<any[]>([]);
  const [chatSessions, setChatSessions] = useState<any[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  
  // Inputs/Interactive state
  const [logValue, setLogValue] = useState('');
  const [logNotes, setLogNotes] = useState('');
  const [logType, setLogType] = useState<'weight' | 'bp_systolic' | 'bp_diastolic' | 'water_ml'>('water_ml');
  const [chatInput, setChatInput] = useState('');
  const [chatLanguage, setChatLanguage] = useState('English');
  const [isSendingMsg, setIsSendingMsg] = useState(false);
  const [foodExplanation, setFoodExplanation] = useState<string | null>(null);
  const [explainingFoodId, setExplainingFoodId] = useState<string | null>(null);
  
  // Emergency State
  const [isEmergencySent, setIsEmergencySent] = useState(false);
  const [emergencyLog, setEmergencyLog] = useState<any>(null);
  const [gpsSimulated, setGpsSimulated] = useState<{ lat: number; lng: number }>({ lat: 37.7749, lng: -122.4194 });
  const [emergencyBanner, setEmergencyBanner] = useState<string | null>(null);

  // Sign up state
  const [showRegister, setShowRegister] = useState(false);
  const [regForm, setRegForm] = useState({
    email: '',
    display_name: '',
    country_code: 'NG',
    state: 'Lagos',
    city: 'Lagos Island',
    life_stage: 'pregnant' as const,
    lmp_date: '2026-01-10',
    preferred_language: 'English',
    partner_name: '',
    partner_email: ''
  });

  // 13 Features-specific states
  // F1: Nutrition Meal Plan Selector
  const [selectedTrimester, setSelectedTrimester] = useState<number>(2);
  const [mealPlanOutput, setMealPlanOutput] = useState<string | null>(null);
  
  // F2: Smart Kick Tracker
  const [kickSession, setKickSession] = useState<{ active: boolean; kicks: number; startTime: number | null }>({ active: false, kicks: 0, startTime: null });
  const [kickResult, setKickResult] = useState<any>(null);

  // F3: Telemedicine specialist list
  const [showTeleConsult, setShowTeleConsult] = useState<any | null>(null);
  const [teleconsultTimer, setTeleconsultTimer] = useState<number>(0);
  const [teleconsultInterval, setTeleconsultInterval] = useState<any>(null);

  // F4: Birth Partner Labor Broadcast
  const [broadcastActive, setBroadcastActive] = useState(false);
  const [broadcastData, setBroadcastData] = useState<any>(null);
  const [contrDuration, setContrDuration] = useState('45');
  const [contrFrequency, setContrFrequency] = useState('5');
  const [dilationCm, setDilationCm] = useState('4');

  // F5: Postpartum AI Circle
  const [circleMessages, setCircleMessages] = useState<any[]>([
    { id: 'cm1', user: 'Anonymous Sunflower', text: 'Struggling with postpartum anxiety. It feels like every little sound makes me jump.', time: '10m ago' },
    { id: 'cm2', user: 'Mama Rose', text: 'I felt the same way during my first month! It gets better. Ensure you sleep when the baby sleeps.', time: '5m ago' }
  ]);
  const [circleInput, setCircleInput] = useState('');

  // F6: Wearable Sync Simulation
  const [wearableData, setWearableData] = useState({ heartRateVariability: 48, sleepHours: 7.2, sleepQuality: 78, steps: 5400 });
  const [wearableSynced, setWearableSynced] = useState<any>(null);

  // F7: Smart Checklist
  const [checklistClimate, setChecklistClimate] = useState<'hot' | 'cold'>('hot');
  const [checklistHospital, setChecklistHospital] = useState<'public' | 'private'>('private');
  const [checklistBirthPlan, setChecklistBirthPlan] = useState<'water' | 'epidural'>('epidural');
  const [checklistItems, setChecklistItems] = useState<Array<{ id: string; text: string; done: boolean; category: string }>>([]);

  // F8: Maternity Rights
  const [selectedRightsCountry, setSelectedRightsCountry] = useState('NG');

  // AI-1: Yoga Audio Player
  const [yogaActive, setYogaActive] = useState(false);
  const [yogaProgress, setYogaProgress] = useState(0);
  const [yogaTimer, setYogaTimer] = useState<any>(null);

  // AI-2: Genetic Risk Assessment
  const [geneticAnswers, setGeneticAnswers] = useState({ diabetes: 'no', pressure: 'no', early: 'no', multiple: 'no' });
  const [geneticReport, setGeneticReport] = useState<any>(null);

  // AI-3: Baby Fruit Growth Visualizer
  const [fruitGestationWeek, setFruitGestationWeek] = useState(25);

  // AI-4: Birth Plan Builder
  const [birthPlanAnswers, setBirthPlanAnswers] = useState({ supportPerson: 'Partner', environment: 'Dimmed lights, warm environment', painRelief: 'Natural / Breathing focus', newbornCare: 'Immediate skin-to-skin contact' });
  const [birthPlanGenerated, setBirthPlanGenerated] = useState<string | null>(null);

  // AI-5: Geolocation AQI Advisor
  const [aqiLevel, setAqiLevel] = useState(62); // Simulated air quality index
  const [tempCelsius, setTempCelsius] = useState(31);

  // --- CUSTOM BUMPSURE STATES ---
  // Onboarding & Partner states
  const [partnerForm, setPartnerForm] = useState({ partner_email: '', partner_code: '' });
  const [isPartnerView, setIsPartnerView] = useState(false);
  const [dispatchedPartnerCode, setDispatchedPartnerCode] = useState<string | null>(null);
  const [showPartnerLogin, setShowPartnerLogin] = useState(false);
  const [otpRetrievalEmail, setOtpRetrievalEmail] = useState('');
  const [retrievedOtpCode, setRetrievedOtpCode] = useState<string | null>(null);
  const [otpLookupError, setOtpLookupError] = useState<string | null>(null);
  const [otpLookupLoading, setOtpLookupLoading] = useState(false);
  const [showOtpFinder, setShowOtpFinder] = useState(false);
  const [regSimpleForm, setRegSimpleForm] = useState({
    email: '',
    display_name: '',
    partner_name: '',
    partner_email: '',
    country_code: 'NG'
  });

  const [simulatedEmails, setSimulatedEmails] = useState<any[]>([]);
  const [selectedEmailId, setSelectedEmailId] = useState<string | null>(null);

  // Country state
  const [allCountries, setAllCountries] = useState<any[]>([]);

  // Hospital locator search states
  const [hospitalSearchRadius, setHospitalSearchRadius] = useState<number>(10);
  const [hospitalTravelMode, setHospitalTravelMode] = useState<'driving' | 'transit' | 'walking'>('driving');
  const [hospitalSearchQuery, setHospitalSearchQuery] = useState('');

  // Name recommender states
  const [nameRecForm, setNameRecForm] = useState({ tribe: 'Yoruba', gender: 'unisex', theme: 'blessing' });
  const [nameRecommendations, setNameRecommendations] = useState<any[]>([]);
  const [loadingNames, setLoadingNames] = useState(false);

  // Video Playing States
  const [aboutVideoPlaying, setAboutVideoPlaying] = useState(true);
  const [exerciseVideoPlaying, setExerciseVideoPlaying] = useState(false);

  // Translation tool states
  const [currentAppLanguage, setCurrentAppLanguage] = useState('English');
  const [isTranslating, setIsTranslating] = useState(false);
  const [translationBanner, setTranslationBanner] = useState<string | null>(null);

  // Ref for messages bottom
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Load profile and setup components
  useEffect(() => {
    fetchProfile();
    // Simulate current geo-location coordinate updates
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setGpsSimulated({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => console.log('Geolocation rejected, using defaults.')
      );
    }
  }, [userId]);

  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  const fetchProfile = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/current', { headers: { 'x-user-id': userId } });
      const data = await res.json();
      if (data.user) {
        setUser(data.user);
        setRegForm({
          email: data.user.email,
          display_name: data.user.display_name,
          country_code: data.user.country_code,
          state: data.user.state,
          city: data.user.city,
          life_stage: data.user.life_stage,
          lmp_date: data.user.lmp_date || '2026-01-10',
          preferred_language: data.user.preferred_language
        });
        // Fetch health logs, emergency contacts, vaccines, foods, hospitals, countries and community stories
        await Promise.all([
          fetchLogs(),
          fetchContacts(),
          fetchVaccines(data.user.id),
          fetchFoods(data.user.id),
          fetchHospitals(data.user.id),
          fetchCountries(),
          fetchStories(),
          fetchChatSessions(data.user.id),
          fetchSimulatedEmails()
        ]);
      }
    } catch (err) {
      console.error('Error loading current user data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchSimulatedEmails = async () => {
    try {
      const headers: any = {};
      if (userId) {
        headers['x-user-id'] = userId;
      }
      const res = await fetch('/api/auth/simulated-emails', { headers });
      const data = await res.json();
      setSimulatedEmails(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error fetching simulated emails:', err);
    }
  };

  useEffect(() => {
    if (activeTab === 'more') {
      fetchSimulatedEmails();
    }
  }, [activeTab]);

  const fetchCountries = async () => {
    try {
      const res = await fetch('/api/countries');
      const data = await res.json();
      setAllCountries(data);
    } catch (err) {
      console.error('Error fetching countries list:', err);
    }
  };

  const fetchLogs = async () => {
    const res = await fetch('/api/health-logs', { headers: { 'x-user-id': userId } });
    setHealthLogs(await res.json());
  };

  const fetchContacts = async () => {
    const res = await fetch('/api/contacts', { headers: { 'x-user-id': userId } });
    setEmergencyContacts(await res.json());
  };

  const fetchVaccines = async (uid: string) => {
    const res = await fetch('/api/vaccines', { headers: { 'x-user-id': uid } });
    setVaccines(await res.json());
  };

  const fetchFoods = async (uid: string) => {
    const res = await fetch('/api/local-foods', { headers: { 'x-user-id': uid } });
    setLocalFoods(await res.json());
  };

  const fetchHospitals = async (uid: string) => {
    const res = await fetch('/api/hospitals', { headers: { 'x-user-id': uid } });
    setHospitals(await res.json());
  };

  const fetchStories = async () => {
    const res = await fetch('/api/community/stories', { headers: { 'x-user-id': userId } });
    setStories(await res.json());
  };

  const fetchChatSessions = async (uid: string) => {
    const res = await fetch('/api/chat/sessions', { headers: { 'x-user-id': uid } });
    const sessions = await res.json();
    setChatSessions(sessions);
    if (sessions.length > 0) {
      setCurrentSessionId(sessions[0].id);
      fetchChatMessages(sessions[0].id);
    } else {
      // Create first session auto
      handleStartNewChat(uid);
    }
  };

  const fetchChatMessages = async (sid: string) => {
    const res = await fetch(`/api/chat/messages/${sid}`);
    setMessages(await res.json());
  };

  // Auth: Register and Login
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(regForm)
      });
      const data = await res.json();
      if (data.user) {
        setUserId(data.user.id);
        setDispatchedPartnerCode(data.partner_code);
        setShowRegister(false);
        alert(`🎉 Profile successfully initialized in Sandbox!\n\n🔑 Your secure Partner Sync OTP (Verification Code) is: ${data.partner_code}\n\nSince this is a simulated sandbox environment, use this code directly to login your partner.`);
      } else {
        alert(data.error || 'Registration failed');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleLoginDemo = async (email: string) => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      const data = await res.json();
      if (data.user) {
        setUserId(data.user.id);
        setShowRegister(false);
      } else {
        alert(data.error);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // --- CUSTOM BUMPSURE INTERACTIVE HANDLERS ---
  const handleRegisterSimple = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/auth/register-simple', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(regSimpleForm)
      });
      const data = await res.json();
      if (data.user) {
        setUserId(data.user.id);
        setUser(data.user);
        setDispatchedPartnerCode(data.partner_code);
        await fetchProfile();
      } else {
        alert(data.error || 'Setup failed');
      }
    } catch (err) {
      console.error('Error in simple registration:', err);
    }
  };

  const handlePartnerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/auth/partner-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(partnerForm)
      });
      const data = await res.json();
      if (data.user) {
        setUserId(data.user.id);
        setUser(data.user);
        setIsPartnerView(true);
        setShowPartnerLogin(false);
        await fetchProfile();
        alert(data.message || 'Access granted!');
      } else {
        alert(data.error || 'Verification failed. Please check details.');
      }
    } catch (err) {
      console.error('Error in partner login:', err);
    }
  };

  const handleRetrieveOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpRetrievalEmail) return;
    setOtpLookupLoading(true);
    setOtpLookupError(null);
    setRetrievedOtpCode(null);
    try {
      const res = await fetch('/api/auth/retrieve-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: otpRetrievalEmail })
      });
      const data = await res.json();
      if (res.ok && data.partner_code) {
        setRetrievedOtpCode(data.partner_code);
      } else {
        setOtpLookupError(data.error || 'Failed to retrieve code.');
      }
    } catch (err) {
      console.error('Error retrieving OTP:', err);
      setOtpLookupError('Server error while looking up OTP.');
    } finally {
      setOtpLookupLoading(false);
    }
  };

  const handleTranslateText = async (textToTranslate: string, sectionKey: string) => {
    if (!textToTranslate || currentAppLanguage === 'English') return;
    setIsTranslating(true);
    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: textToTranslate, targetLanguage: currentAppLanguage })
      });
      const data = await res.json();
      if (data.translatedText) {
        setTranslationBanner(`Translated successfully to ${currentAppLanguage}!`);
        // We'll return it so the UI can render it
        return data.translatedText;
      }
    } catch (err) {
      console.error('Translation error:', err);
    } finally {
      setIsTranslating(false);
    }
  };

  const handleGenerateNames = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingNames(true);
    try {
      const res = await fetch('/api/names/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          country: user?.country_code || regSimpleForm.country_code || 'NG',
          tribe: nameRecForm.tribe,
          gender: nameRecForm.gender,
          theme: nameRecForm.theme
        })
      });
      const data = await res.json();
      if (data.names) {
        setNameRecommendations(data.names);
      }
    } catch (err) {
      console.error('Error generating baby names:', err);
    } finally {
      setLoadingNames(false);
    }
  };

  // Health log submit
  const handleAddLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logValue) return;
    try {
      const parsedVal = Number(logValue);
      const res = await fetch('/api/health-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
        body: JSON.stringify({ log_type: logType, value: parsedVal, notes: logNotes })
      });
      const data = await res.json();
      if (data.log) {
        setHealthLogs(prev => [data.log, ...prev]);
        setLogValue('');
        setLogNotes('');
        
        // Critical auto emergency check
        if (data.triggerAlert) {
          triggerEmergencyWorkflow(data.alertReason);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  // F1: Generate AI Meal Plan
  const handleGenerateMealPlan = () => {
    const currentCountry = user?.country_code || 'US';
    const safetyGuide = currentCountry === 'NG' 
      ? 'Focusing on Iron-rich Ugu, plantains, beans, whole grains, eggs, and dynamic proteins. Rich in local folic acid.'
      : 'Focusing on spinach, avocado, lean salmon, yogurt, leafy kales, quinoa, and lentils.';
    
    setMealPlanOutput(`🍎 **BumpSure Personalized Week Plan (Trimester ${selectedTrimester})**
    
- **Breakfast**: Oatmeal cooked with milk, sliced bananas, and handful of toasted pumpkin seeds (highly supportive for spinal neural tube development).
- **Lunch**: Rich brown rice with steam-cooked ${currentCountry === 'NG' ? 'Ugu & Pumpkin leaves' : 'collard greens'}, grilled mackerel, and sliced avocado (brain fats).
- **Snack**: Cultured yogurt or local fresh citrus (excellent Vitamin C to optimize vegetable iron absorption).
- **Dinner**: Protein broth stew cooked with carrots, local sweet potatoes, and organic poultry.
- **Tip**: ${safetyGuide} Drink 2.5 Liters of water today!`);
  };

  // F1: Explaining local food safe properties
  const handleExplainFood = async (food: any) => {
    setExplainingFoodId(food.id);
    setFoodExplanation(null);
    try {
      const res = await fetch('/api/local-foods/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ foodName: food.name, trimester: selectedTrimester })
      });
      const data = await res.json();
      setFoodExplanation(data.explanation);
    } catch (err) {
      console.error(err);
    } finally {
      setExplainingFoodId(null);
    }
  };

  // F2: Smart Kick session controls
  const handleStartKickSession = () => {
    setKickSession({ active: true, kicks: 0, startTime: Date.now() });
    setKickResult(null);
  };

  const handleRecordKick = () => {
    if (!kickSession.active) return;
    setKickSession(prev => ({ ...prev, kicks: prev.kicks + 1 }));
  };

  const handleEndKickSession = async () => {
    if (!kickSession.active || !kickSession.startTime) return;
    const durationMs = Date.now() - kickSession.startTime;
    try {
      const res = await fetch('/api/kick-patterns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
        body: JSON.stringify({ total_kicks: kickSession.kicks, duration_ms: durationMs })
      });
      const data = await res.json();
      setKickResult(data);
      setKickSession({ active: false, kicks: 0, startTime: null });
      fetchLogs(); // refresh timeline
      
      if (data.alert_triggered) {
        triggerEmergencyWorkflow(data.alertReason);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // F3: Teleconsult Simulation
  const handleStartTeleconsult = (specialist: any) => {
    setShowTeleConsult(specialist);
    setTeleconsultTimer(45); // simulated connection duration
    const interval = setInterval(() => {
      setTeleconsultTimer(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    setTeleconsultInterval(interval);
  };

  const handleCloseTeleconsult = () => {
    if (teleconsultInterval) {
      clearInterval(teleconsultInterval);
    }
    setShowTeleConsult(null);
  };

  // F4: Birth Partner Broadcasting
  const handleStartBroadcast = async () => {
    try {
      const res = await fetch('/api/labor/broadcast/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
        body: JSON.stringify({ gps_lat: gpsSimulated.lat, gps_lng: gpsSimulated.lng })
      });
      const data = await res.json();
      setBroadcastData(data);
      setBroadcastActive(true);
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateBroadcast = async () => {
    try {
      const res = await fetch('/api/labor/broadcast/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
        body: JSON.stringify({
          contraction_duration: Number(contrDuration),
          contraction_frequency: Number(contrFrequency),
          dilation_cm: Number(dilationCm)
        })
      });
      const data = await res.json();
      setBroadcastData(data);
      fetchLogs(); // refresh general logs
    } catch (err) {
      console.error(err);
    }
  };

  // F5: Postpartum mental health AI circles
  const handleSendCircleMsg = () => {
    if (!circleInput.trim()) return;
    const newMsg = {
      id: 'cm-' + Math.random(),
      user: 'Anonymous ' + (user?.preferred_language === 'English' ? 'Orchid' : 'Lotus'),
      text: circleInput,
      time: 'Just now'
    };
    setCircleMessages(prev => [...prev, newMsg]);

    // Check distress keywords
    const lower = circleInput.toLowerCase();
    if (lower.includes('hurt myself') || lower.includes('end my life') || lower.includes('cannot take this anymore') || lower.includes('depression')) {
      alert('🚨 SYSTEM NOTICE: Acute postpartum support threshold detected. We are immediately highlighting our supportive therapist directory and 24/7 National Maternal Suicide Helpline (1-833-TLC-MAMA). Hang in there, you are not alone.');
    }
    setCircleInput('');
  };

  // F6: Wearable sync handler
  const handleWearableSync = async () => {
    try {
      const res = await fetch('/api/wearable/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
        body: JSON.stringify(wearableData)
      });
      const data = await res.json();
      setWearableSynced(data);
    } catch (err) {
      console.error(err);
    }
  };

  // F7: Smart Birth Hospital Bag Checklist Generator
  const handleGenerateChecklist = () => {
    const items = [
      { id: 'c1', text: 'Official Identification, medical history records, and BumpSure Insurance guide', done: true, category: 'Documents' },
      { id: 'c2', text: 'Warm loose slippers & non-slip wool socks (important to preserve maternal heat)', done: false, category: 'Clothing' },
      { id: 'c3', text: 'Comfortable maternity gowns and 3 nursing bras', done: false, category: 'Clothing' },
      { id: 'c4', text: 'Long-length phone chargers (hospital outlets are often distant from beds)', done: false, category: 'Essentials' },
      { id: 'c5', text: 'Fragrance-free organic baby wipes and 2 packs of postpartum pads', done: false, category: 'Postpartum care' }
    ];

    if (checklistClimate === 'hot') {
      items.push({ id: 'c6', text: 'Light breathable cotton wraps and facial spray mist', done: false, category: 'Climate Specific' });
    } else {
      items.push({ id: 'c7', text: 'Heated baby blankets and heavy fleece robe for mother', done: false, category: 'Climate Specific' });
    }

    if (checklistHospital === 'public') {
      items.push({ id: 'c8', text: 'Personal toiletries, bed pad covers, and baby formula backup', done: false, category: 'Hospital Requirements' });
    }

    if (checklistBirthPlan === 'water') {
      items.push({ id: 'c9', text: 'Water-safe sports bra, warm large towels, and waterproof birth pool liners', done: false, category: 'Water Birth Specialized' });
    } else {
      items.push({ id: 'c10', text: 'Comfort pillows for labor position bracing', done: false, category: 'Pain Relief Support' });
    }

    setChecklistItems(items);
  };

  const toggleChecklistItem = (id: string) => {
    setChecklistItems(prev => prev.map(item => item.id === id ? { ...item, done: !item.done } : item));
  };

  // AI-1: Prenatal Yoga player
  const handleToggleYoga = () => {
    if (yogaActive) {
      clearInterval(yogaTimer);
      setYogaActive(false);
    } else {
      setYogaActive(true);
      const timer = setInterval(() => {
        setYogaProgress(p => {
          if (p >= 100) return 0;
          return p + 2;
        });
      }, 500);
      setYogaTimer(timer);
    }
  };

  // AI-2: Genetic risk assessment scoring
  const handleEvaluateGenetic = () => {
    let score = 0;
    let factors = [];
    if (geneticAnswers.diabetes === 'yes') {
      score += 35;
      factors.push('Family history of high blood sugar indices points to elevated risk of Gestational Diabetes Mellitus.');
    }
    if (geneticAnswers.pressure === 'yes') {
      score += 40;
      factors.push('Maternal history of chronic hyper-tension indicates higher screening threshold for Preeclampsia.');
    }
    if (geneticAnswers.early === 'yes') {
      score += 25;
      factors.push('Previous early deliveries requires extra attention to cervix density measurements around week 18.');
    }
    if (geneticAnswers.multiple === 'yes') {
      score += 15;
      factors.push('Multi-gestational (twins/triplets) development naturally adjusts calorie targets upwards by 300kcal.');
    }

    const tier = score > 60 ? 'High Care Precaution' : score > 20 ? 'Moderate Alert Monitoring' : 'Standard Pregnancy Path';
    setGeneticReport({
      score,
      tier,
      recommendations: factors.length > 0 ? factors : ['Your genetic profile points to safe standard development. Stay hydrated and monitor kick milestones daily.']
    });
  };

  // AI-4: Birth plan builder generator
  const handleBuildBirthPlan = () => {
    setBirthPlanGenerated(`📜 **OFFICIAL BUMPSURE BIRTH PLAN DOCUMENT**
--------------------------------------------------
**Prepared For**: ${user?.display_name || 'Mama'}
**Estimated Delivery Date**: ${user?.due_date || 'TBD'}
**Preferred Language**: ${user?.preferred_language || 'English'}

**1. Delivery Support & Environment**:
- Primary birth partner: ${birthPlanAnswers.supportPerson}
- Room setup requested: ${birthPlanAnswers.environment}

**2. Pain Relief Strategy**:
- Preference: ${birthPlanAnswers.painRelief}

**3. Newborn Care After Delivery**:
- Immediate actions requested: ${birthPlanAnswers.newbornCare}

*Note: This birth plan is printed securely using BumpSure's PDFKit proxy. Keep a printed copy inside your hospital folder.*`);
  };

  // AI-5: Get AQI guidance
  const getAqiGuidance = (aqi: number) => {
    if (aqi <= 50) return { label: 'Optimal Safe Air', color: 'text-emerald-500', advice: 'Excellent air index! Great opportunity for outdoor exercises or a 30-minute prenatal walk.' };
    if (aqi <= 100) return { label: 'Moderate Quality', color: 'text-amber-500', advice: 'Slight sensitivity may be present. Maintain comfortable ventilation and stay hydrated with 2.8L of water.' };
    return { label: 'Heavy Pollution/Smog Alert', color: 'text-red-500', advice: 'Avoid strenuous outdoor activities today. Keep windows closed and operate indoor filters.' };
  };

  // THE COMPLIANT 5-STEP EMERGENCY ALARM WORKFLOW
  const triggerEmergencyWorkflow = async (reason: string) => {
    setIsEmergencySent(true);
    setEmergencyBanner(reason);
    setActiveTab('home'); // Bring to main dashboard screen to see emergency card

    try {
      const res = await fetch('/api/emergency/alert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
        body: JSON.stringify({
          alert_type: reason,
          vital_signs: {
            detected_at: new Date().toISOString(),
            lmp_weeks: 25,
            bp_systolic: 165,
            bp_diastolic: 112
          },
          gps_coords: gpsSimulated
        })
      });
      const data = await res.json();
      setEmergencyLog(data.log);
    } catch (err) {
      console.error('Error dispatching SOS', err);
    }
  };

  // Reset Emergency SOS Simulation
  const handleResetEmergency = () => {
    setIsEmergencySent(false);
    setEmergencyBanner(null);
    setEmergencyLog(null);
  };

  // Chat BumpChat: Start new session
  const handleStartNewChat = async (uid: string) => {
    try {
      const res = await fetch('/api/chat/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': uid },
        body: JSON.stringify({ language: chatLanguage })
      });
      const session = await res.json();
      setChatSessions(prev => [session, ...prev]);
      setCurrentSessionId(session.id);
      fetchChatMessages(session.id);
    } catch (err) {
      console.error(err);
    }
  };

  // Chat BumpChat: Send message
  const handleSendChatMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !currentSessionId) return;

    const userText = chatInput;
    setChatInput('');
    setIsSendingMsg(true);

    // Optimistically insert user message in local view
    const tempUserMsg = { id: 'temp-' + Date.now(), role: 'user', content: userText, timestamp: new Date().toISOString() };
    setMessages(prev => [...prev, tempUserMsg]);

    try {
      const res = await fetch('/api/chat/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
        body: JSON.stringify({ sessionId: currentSessionId, content: userText })
      });
      const data = await res.json();
      if (data.message) {
        // Replace user list with saved message or update messages
        setMessages(prev => prev.filter(m => !m.id.startsWith('temp-')).concat(data.message));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSendingMsg(false);
    }
  };

  // Community Stories Share
  const [newStoryText, setNewStoryText] = useState('');
  const [storyAnonymous, setStoryAnonymous] = useState(false);
  const handlePostStory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStoryText.trim()) return;
    try {
      const res = await fetch('/api/community/stories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
        body: JSON.stringify({ content: newStoryText, is_anonymous: storyAnonymous })
      });
      const newStory = await res.json();
      setStories(prev => [newStory, ...prev]);
      setNewStoryText('');
    } catch (err) {
      console.error(err);
    }
  };

  const handleLikeStory = async (storyId: string) => {
    try {
      const res = await fetch(`/api/community/stories/${storyId}/like`, { method: 'POST' });
      const updated = await res.json();
      setStories(prev => prev.map(s => s.id === storyId ? { ...s, likes: updated.likes } : s));
    } catch (err) {
      console.error(err);
    }
  };

  // Trigger daily vaccine schedules (cron simulation)
  const [vaccineCronOutput, setVaccineCronOutput] = useState<any>(null);
  const [triggeringCron, setTriggeringCron] = useState(false);
  const handleTriggerVaccineCron = async () => {
    setTriggeringCron(true);
    try {
      const res = await fetch('/api/cron/trigger-vaccines', {
        method: 'POST',
        headers: { 'x-user-id': userId }
      });
      setVaccineCronOutput(await res.json());
    } catch (err) {
      console.error(err);
    } finally {
      setTriggeringCron(false);
    }
  };

  return (
    <div className={`min-h-screen font-sans ${theme === 'dark' ? 'bg-zinc-950 text-zinc-100' : 'bg-slate-50 text-slate-800'}`}>
      
      {/* PARTNER SHARED ACCESS MODAL */}
      {showPartnerLogin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl transition-all ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800 text-zinc-100' : 'bg-white border-slate-200 text-slate-800'}`}>
            <div className="flex items-center justify-between border-b pb-3 mb-4">
              <h3 className="font-bold text-lg text-rose-500 flex items-center space-x-2">
                <Users className="w-5 h-5" />
                <span>Partner Shared Login</span>
              </h3>
              <button 
                onClick={() => setShowPartnerLogin(false)}
                className="text-zinc-400 hover:text-zinc-600 font-bold"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-zinc-500 mb-4 leading-relaxed">
              Log in securely as a birth partner to view real-time kick counters, contraction timelines, health alerts, and active GPS location coordinates.
            </p>
            <form onSubmit={handlePartnerLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1 text-zinc-600 dark:text-zinc-400">Partner Email Address</label>
                <input
                  type="email"
                  value={partnerForm.partner_email}
                  onChange={(e) => setPartnerForm({ ...partnerForm, partner_email: e.target.value })}
                  placeholder="partner@gmail.com"
                  className={`w-full p-2.5 rounded-xl border text-sm ${theme === 'dark' ? 'bg-zinc-800 border-zinc-700 text-white' : 'bg-slate-50 border-slate-200'}`}
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1 text-zinc-600 dark:text-zinc-400">Partner Verification Code</label>
                <input
                  type="text"
                  value={partnerForm.partner_code}
                  onChange={(e) => setPartnerForm({ ...partnerForm, partner_code: e.target.value })}
                  placeholder="E.g., BUMP-123456"
                  className={`w-full p-2.5 rounded-xl border text-sm font-mono tracking-wider ${theme === 'dark' ? 'bg-zinc-800 border-zinc-700 text-white' : 'bg-slate-50 border-slate-200'}`}
                  required
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 bg-rose-500 hover:bg-rose-600 text-white font-bold rounded-xl text-xs transition shadow-lg shadow-rose-500/20"
              >
                Verify & Sync Portal
              </button>
            </form>

            {/* RETRIEVE OTP HELPER */}
            <div className="mt-4 pt-4 border-t border-slate-150 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setShowOtpFinder(!showOtpFinder)}
                className="text-xs text-rose-500 hover:text-rose-600 font-semibold flex items-center justify-center w-full space-x-1"
              >
                <span>{showOtpFinder ? '✕ Hide Helper' : '🔑 Can\'t find OTP? Retrieve Simulated Code instantly'}</span>
              </button>

              {showOtpFinder && (
                <form onSubmit={handleRetrieveOtp} className="mt-3 p-3 rounded-xl bg-slate-50 dark:bg-zinc-950 border border-slate-100 dark:border-zinc-800 space-y-2">
                  <p className="text-[10px] text-zinc-500 leading-tight">
                    Enter the registered Mother's or Partner's email address to instantly fetch the active simulated OTP from our sandbox database:
                  </p>
                  <div className="flex space-x-1.5">
                    <input
                      type="email"
                      value={otpRetrievalEmail}
                      onChange={(e) => setOtpRetrievalEmail(e.target.value)}
                      placeholder="E.g., mother@gmail.com"
                      className={`flex-1 p-1.5 rounded-lg border text-[11px] ${theme === 'dark' ? 'bg-zinc-900 border-zinc-700 text-white' : 'bg-white border-slate-200'}`}
                      required
                    />
                    <button
                      type="submit"
                      disabled={otpLookupLoading}
                      className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-900 text-white text-[11px] font-bold rounded-lg transition disabled:opacity-50 shrink-0"
                    >
                      {otpLookupLoading ? 'Searching...' : 'Retrieve OTP'}
                    </button>
                  </div>

                  {retrievedOtpCode && (
                    <div className="p-2 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-center space-y-1">
                      <span className="block text-[10px] text-emerald-800 dark:text-emerald-300 font-semibold">🔒 RETRIEVED SIMULATED OTP / PARTNER CODE:</span>
                      <strong className="block text-sm font-mono text-emerald-600 dark:text-emerald-400 select-all cursor-pointer">
                        {retrievedOtpCode}
                      </strong>
                      <span className="block text-[9px] text-zinc-400">Copy this code and paste it in the Verification field above!</span>
                    </div>
                  )}

                  {otpLookupError && (
                    <p className="text-[10px] text-rose-500 text-center font-medium">
                      ⚠️ {otpLookupError}
                    </p>
                  )}
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TRANSLATION SUCCESS BANNER */}
      {translationBanner && (
        <div className="mx-4 mt-4 p-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 text-white text-xs font-semibold flex items-center justify-between shadow-md z-50 relative">
          <div className="flex items-center space-x-2">
            <Languages className="w-4 h-4 animate-bounce" />
            <span>{translationBanner}</span>
          </div>
          <button onClick={() => setTranslationBanner(null)} className="font-bold">✕</button>
        </div>
      )}
      
      {/* HEADER / NAVIGATION BAR */}
      <header className={`sticky top-0 z-40 border-b px-4 py-3 flex items-center justify-between backdrop-blur-md ${theme === 'dark' ? 'bg-zinc-900/90 border-zinc-800' : 'bg-white/90 border-slate-200'}`}>
        <div className="flex items-center space-x-2">
          <div className="w-10 h-10 rounded-full bg-rose-500 flex items-center justify-center text-white shadow-lg shadow-rose-500/20">
            <Heart className="w-6 h-6 fill-white stroke-rose-500 stroke-[3px] animate-pulse" />
          </div>
          <div>
            <span className="text-xl font-bold tracking-tight bg-gradient-to-r from-rose-500 via-pink-500 to-amber-500 bg-clip-text text-transparent">BumpSure</span>
            <span className="text-xs block text-rose-500/80 font-medium">Global Maternal Safety Net</span>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {/* Global Translation dropdown */}
          <div className="flex items-center space-x-1.5 border rounded-lg px-2 py-1 bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-400">
            <Languages className="w-4 h-4" />
            <select
              value={currentAppLanguage}
              onChange={(e) => {
                setCurrentAppLanguage(e.target.value);
                setTranslationBanner(`Translating app contents to ${e.target.value}...`);
                setTimeout(() => setTranslationBanner(null), 3000);
              }}
              className="bg-transparent text-xs font-semibold focus:outline-none cursor-pointer text-amber-900 dark:text-amber-200"
              title="Select App Language"
            >
              <option value="English" className="text-zinc-950">English</option>
              <option value="Spanish" className="text-zinc-950">Español (Spanish)</option>
              <option value="French" className="text-zinc-950">Français (French)</option>
              <option value="Yoruba" className="text-zinc-950">Yorùbá (Yoruba)</option>
              <option value="Igbo" className="text-zinc-950">Igbo (Igbo)</option>
              <option value="Hausa" className="text-zinc-950">Hausa (Hausa)</option>
              <option value="Zulu" className="text-zinc-950">isiZulu (Zulu)</option>
              <option value="Arabic" className="text-zinc-950">العربية (Arabic)</option>
              <option value="Hindi" className="text-zinc-950">हिन्दी (Hindi)</option>
              <option value="Bengali" className="text-zinc-950">বাংলা (Bengali)</option>
            </select>
          </div>

          {/* Partner Status or Partner Access Link */}
          {isPartnerView ? (
            <div className="hidden md:flex items-center space-x-1 px-2 py-1 rounded bg-amber-600 text-white text-xs font-semibold animate-pulse">
              <Users className="w-3 h-3" />
              <span>Partner View: {user?.partner_name}</span>
            </div>
          ) : (
            <button
              onClick={() => setShowPartnerLogin(!showPartnerLogin)}
              className="text-xs px-2.5 py-1.5 rounded-lg border border-rose-500/20 text-rose-500 hover:bg-rose-500/10 font-semibold"
            >
              Partner Code
            </button>
          )}

          {/* Theme switcher */}
          <button 
            id="theme-btn"
            onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} 
            className={`p-2 rounded-lg border transition ${theme === 'dark' ? 'border-zinc-800 bg-zinc-800 hover:bg-zinc-700 text-amber-400' : 'border-slate-200 bg-slate-100 hover:bg-slate-200 text-zinc-600'}`}
            title="Toggle theme"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>

          {/* Quick SOS Trigger Button */}
          <button 
            id="emergency-sos-btn"
            onClick={() => triggerEmergencyWorkflow('User Manual SOS Panic Trigger')}
            className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold text-xs flex items-center space-x-1.5 transition animate-pulse"
          >
            <ShieldAlert className="w-4 h-4" />
            <span>SOS</span>
          </button>
        </div>
      </header>

      {/* EMERGENCY HELP BANNER REASSURANCE CARD */}
      {isEmergencySent && (
        <div className="mx-4 mt-4 p-4 rounded-xl border border-red-200 bg-red-50 text-red-900 shadow-lg">
          <div className="flex items-start space-x-3">
            <div className="p-2 bg-red-600 rounded-lg text-white">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div className="flex-1">
              <h3 className="font-bold text-lg text-red-950">🚨 Help is on the way!</h3>
              <p className="text-sm mt-0.5">
                Our emergency proxy has immediately processed the trigger: <strong>{emergencyBanner}</strong>.
              </p>
              <div className="mt-3 p-3 bg-white/70 border border-red-100 rounded-lg text-xs font-mono space-y-1 text-red-950">
                <p>🛰️ <strong>GPS coordinate lock</strong>: {gpsSimulated.lat.toFixed(5)}, {gpsSimulated.lng.toFixed(5)}</p>
                {emergencyLog && emergencyLog.dispatched_alerts ? (
                  <div className="mt-2">
                    <p className="font-bold border-b border-red-200 pb-1 text-red-800">DISPATCHED CHANNELS STATUS:</p>
                    <ul className="list-disc pl-4 space-y-1 mt-1">
                      {emergencyLog.dispatched_alerts.map((al: any, i: number) => (
                        <li key={i}>
                          <span className="capitalize font-semibold">{al.type}</span> ({al.recipient}) - {al.channel} &rarr; <span className="text-emerald-700 font-bold">{al.status}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <p className="animate-pulse">Broadcasting priority SMS to Husband/Partner & urgent medical charts to your OB-GYN...</p>
                )}
              </div>
              <div className="mt-3 flex space-x-2">
                <button 
                  onClick={() => alert(`Showing map for current location: lat ${gpsSimulated.lat}, lng ${gpsSimulated.lng}`)}
                  className="px-3 py-1 bg-red-800 hover:bg-red-950 text-white rounded-lg text-xs font-semibold transition"
                >
                  View Active GPS Map
                </button>
                <button 
                  onClick={handleResetEmergency}
                  className="px-3 py-1 bg-white hover:bg-slate-100 border border-red-200 text-red-800 rounded-lg text-xs font-semibold transition"
                >
                  I am Safe (Reset Alert)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DEMO USER PANEL */}
      <div className={`mx-4 mt-4 p-3 rounded-xl border flex flex-wrap items-center justify-between text-xs gap-2 ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-amber-50/50 border-amber-200/50'}`}>
        <div className="flex items-center space-x-2">
          <div className="p-1.5 rounded-full bg-rose-100 text-rose-600">
            <User className="w-4 h-4" />
          </div>
          <div>
            <p className="font-semibold text-slate-800 dark:text-zinc-200">
              {isLoading ? 'Loading profile...' : `Signed in: ${user?.display_name || 'Mama Bear'} (${user?.city}, ${user?.country_code})`}
            </p>
            <p className="text-zinc-500">Gestational Target: 25 Weeks (Due: {user?.due_date})</p>
          </div>
        </div>
        
        <div className="flex space-x-1">
          <button 
            onClick={() => handleLoginDemo('p.godspower9045@miva.edu.ng')} 
            className="px-2.5 py-1 rounded bg-rose-100 hover:bg-rose-200 text-rose-800 font-medium transition"
          >
            Demo Mama Profile
          </button>
          <button 
            onClick={() => setShowRegister(!showRegister)} 
            className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-white font-medium transition"
          >
            {showRegister ? 'Close Form' : 'Register New'}
          </button>
        </div>
      </div>

      {/* SIGN UP / PROFILE ONBOARDING FORM */}
      {showRegister && (
        <div className={`mx-4 mt-3 p-4 rounded-xl border shadow-md ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200'}`}>
          <h3 className="font-bold text-sm mb-3 text-rose-600 flex items-center space-x-1">
            <Sparkles className="w-4 h-4" />
            <span>BumpSure Smart Onboarding Form</span>
          </h3>

          {/* SANDBOX NOTIFICATION */}
          <div className="mb-4 p-3 rounded-xl border border-rose-500/10 bg-rose-500/5 text-xs text-rose-800 dark:text-rose-400 space-y-1">
            <p className="font-bold flex items-center space-x-1">
              <Info className="w-4 h-4 text-rose-600 shrink-0" />
              <span>🔒 Sandbox SMS & Email Simulation Active</span>
            </p>
            <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed text-[11px]">
              To maintain absolute credential security in your workspace sandbox, live Twilio/email SMTP routing is simulated. Upon registering, your secure Partner Sync OTP (Verification Code) will be displayed <strong>instantly in the UI</strong> and alert popup!
            </p>
          </div>

          <form onSubmit={handleRegister} className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-medium mb-1 text-zinc-500">Email Address (Maternal profile identifier)</label>
              <input 
                type="email" 
                value={regForm.email} 
                onChange={e => setRegForm({...regForm, email: e.target.value})}
                placeholder="mother@gmail.com"
                className={`w-full p-2 rounded border ${theme === 'dark' ? 'bg-zinc-800 border-zinc-700 text-white' : 'bg-slate-50 border-slate-200'}`}
                required 
              />
            </div>
            <div>
              <label className="block font-medium mb-1 text-zinc-500">Display / Caring Name</label>
              <input 
                type="text" 
                value={regForm.display_name} 
                onChange={e => setRegForm({...regForm, display_name: e.target.value})}
                placeholder="E.g., Jane Doe"
                className={`w-full p-2 rounded border ${theme === 'dark' ? 'bg-zinc-800 border-zinc-700 text-white' : 'bg-slate-50 border-slate-200'}`}
                required 
              />
            </div>
            <div>
              <label className="block font-medium mb-1 text-zinc-500">Country of Care (Loads specific Vaccine & Foods guide)</label>
              <select 
                value={regForm.country_code} 
                onChange={e => setRegForm({...regForm, country_code: e.target.value})}
                className={`w-full p-2 rounded border ${theme === 'dark' ? 'bg-zinc-800 border-zinc-700 text-white' : 'bg-slate-50 border-slate-200'}`}
              >
                {allCountries.length > 0 ? (
                  allCountries.map((c) => (
                    <option key={c.code} value={c.code}>
                      {getFlagEmoji(c.code)} {c.name} ({c.emergency_ambulance_number})
                    </option>
                  ))
                ) : (
                  <>
                    <option value="US">🇺🇸 United States (911)</option>
                    <option value="NG">🇳🇬 Nigeria (112)</option>
                    <option value="IN">🇮🇳 India (102)</option>
                    <option value="KE">🇰🇪 Kenya (999)</option>
                    <option value="CA">🇨🇦 Canada (911)</option>
                  </>
                )}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1 text-zinc-500">Maternal Stage</label>
              <select 
                value={regForm.life_stage} 
                onChange={e => setRegForm({...regForm, life_stage: e.target.value as any})}
                className={`w-full p-2 rounded border ${theme === 'dark' ? 'bg-zinc-800 border-zinc-700 text-white' : 'bg-slate-50 border-slate-200'}`}
              >
                <option value="ttc">Trying to Conceive</option>
                <option value="pregnant">Currently Pregnant</option>
                <option value="postpartum">Postpartum (Baby's First Year)</option>
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1 text-zinc-500">First Day of Last Period (LMP)</label>
              <input 
                type="date" 
                value={regForm.lmp_date} 
                onChange={e => setRegForm({...regForm, lmp_date: e.target.value})}
                className={`w-full p-2 rounded border ${theme === 'dark' ? 'bg-zinc-800 border-zinc-700 text-white' : 'bg-slate-50 border-slate-200'}`}
              />
            </div>
            <div>
              <label className="block font-medium mb-1 text-zinc-500">State / Region</label>
              <input 
                type="text" 
                value={regForm.state} 
                onChange={e => setRegForm({...regForm, state: e.target.value})}
                className={`w-full p-2 rounded border ${theme === 'dark' ? 'bg-zinc-800 border-zinc-700 text-white' : 'bg-slate-50 border-slate-200'}`}
              />
            </div>

            <div className="md:col-span-2 border-t border-slate-100 dark:border-zinc-800 pt-3 mt-1">
              <h4 className="font-bold text-xs text-rose-500 mb-1.5">Husband / Support Partner (Instant Welcome Sync Email)</h4>
              <p className="text-[10px] text-zinc-400 mb-2">
                We will instantly dispatch a beautifully written, humanized welcome email explaining the importance of BumpSure, their role, and their secure OTP.
              </p>
            </div>

            <div>
              <label className="block font-medium mb-1 text-zinc-500">Husband / Partner Name</label>
              <input 
                type="text" 
                value={regForm.partner_name} 
                onChange={e => setRegForm({...regForm, partner_name: e.target.value})}
                placeholder="E.g., John Doe"
                className={`w-full p-2 rounded border ${theme === 'dark' ? 'bg-zinc-800 border-zinc-700 text-white' : 'bg-slate-50 border-slate-200'}`}
              />
            </div>
            <div>
              <label className="block font-medium mb-1 text-zinc-500">Husband / Partner Email</label>
              <input 
                type="email" 
                value={regForm.partner_email} 
                onChange={e => setRegForm({...regForm, partner_email: e.target.value})}
                placeholder="husband@example.com"
                className={`w-full p-2 rounded border ${theme === 'dark' ? 'bg-zinc-800 border-zinc-700 text-white' : 'bg-slate-50 border-slate-200'}`}
              />
            </div>

            <div className="md:col-span-2">
              <button 
                type="submit" 
                className="w-full bg-rose-500 hover:bg-rose-600 text-white p-2.5 rounded font-bold transition flex items-center justify-center space-x-1"
              >
                <Check className="w-4 h-4" />
                <span>Initialize Maternal Profile & Save securely to Supabase</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MAIN CONTAINER CONTENT - MOUNTED COMPONENT TAB VIEW */}
      <main className="max-w-4xl mx-auto px-4 py-6 pb-24">

        {/* ==================== TAB 1: HOME DASHBOARD ==================== */}
        {activeTab === 'home' && (
          <div className="space-y-6">

            {/* BUMPSURE LOVELY WELCOME & SIMPLE SIGN UP PROMPT */}
            {(!user || user.id === 'demo-mom-123') ? (
              <div className="p-6 rounded-3xl border bg-gradient-to-br from-rose-500 via-pink-500 to-amber-500 text-white shadow-xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-xl" />
                <h3 className="text-xl font-bold mb-2 flex items-center space-x-2">
                  <Sparkles className="w-5 h-5 animate-pulse" />
                  <span>Hello Mama, Welcome to your Sanctuary 🌸</span>
                </h3>
                <p className="text-sm text-rose-50/90 mb-4 leading-relaxed">
                  Every mother deserve pristine predictive care, warmth, and reliable emergency safety. We invite you to set up your shared maternal safety net in 30 seconds. Your birth partner will instantly receive a custom verification code to sync with your baby kicks, contraction alerts, and real-time medical logs!
                </p>

                <form onSubmit={handleRegisterSimple} className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/20 space-y-3">
                  <p className="text-[11px] uppercase tracking-wider font-bold text-amber-200">Start Simple Secure Connection</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-slate-900">
                    <div>
                      <label className="block text-[11px] font-semibold text-white/95 mb-0.5">Your Name</label>
                      <input
                        type="text"
                        value={regSimpleForm.display_name}
                        onChange={(e) => setRegSimpleForm({ ...regSimpleForm, display_name: e.target.value })}
                        placeholder="E.g., Jane Doe"
                        className="w-full p-2 rounded-lg bg-white/95 border-none text-xs focus:ring-2 focus:ring-amber-300"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-white/95 mb-0.5">Your Email</label>
                      <input
                        type="email"
                        value={regSimpleForm.email}
                        onChange={(e) => setRegSimpleForm({ ...regSimpleForm, email: e.target.value })}
                        placeholder="mother@gmail.com"
                        className="w-full p-2 rounded-lg bg-white/95 border-none text-xs focus:ring-2 focus:ring-amber-300"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-white/95 mb-0.5">Partner's Name</label>
                      <input
                        type="text"
                        value={regSimpleForm.partner_name}
                        onChange={(e) => setRegSimpleForm({ ...regSimpleForm, partner_name: e.target.value })}
                        placeholder="E.g., John Doe"
                        className="w-full p-2 rounded-lg bg-white/95 border-none text-xs focus:ring-2 focus:ring-amber-300"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-white/95 mb-0.5">Partner's Email</label>
                      <input
                        type="email"
                        value={regSimpleForm.partner_email}
                        onChange={(e) => setRegSimpleForm({ ...regSimpleForm, partner_email: e.target.value })}
                        placeholder="partner@gmail.com"
                        className="w-full p-2 rounded-lg bg-white/95 border-none text-xs focus:ring-2 focus:ring-amber-300"
                        required
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-[11px] font-semibold text-white/95 mb-0.5">Country of Tradition & Care</label>
                      <select
                        value={regSimpleForm.country_code}
                        onChange={(e) => setRegSimpleForm({ ...regSimpleForm, country_code: e.target.value })}
                        className="w-full p-2 rounded-lg bg-white/95 border-none text-xs focus:ring-2 focus:ring-amber-300"
                      >
                        {allCountries.map((c) => (
                          <option key={c.code} value={c.code}>{getFlagEmoji(c.code)} {c.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2 bg-amber-400 hover:bg-amber-300 text-slate-900 font-bold rounded-xl text-xs transition uppercase shadow-md"
                  >
                    Generate & Send Verification Code 🚀
                  </button>
                </form>
              </div>
            ) : (
              <div className="p-5 rounded-3xl border border-emerald-500/10 bg-emerald-500/5 flex items-start space-x-3 text-xs leading-relaxed">
                <div className="p-2 bg-emerald-500 rounded-2xl text-white">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-emerald-950 dark:text-emerald-400 text-sm">💖 Maternal Security Connection is Active</h4>
                  <p className="text-zinc-600 dark:text-zinc-300 mt-1">
                    Your shared safety net is fully configured for <strong>{user?.display_name}</strong> and your partner <strong>{user?.partner_name}</strong>.
                  </p>
                  <div className="mt-2 inline-flex items-center space-x-2 bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-2.5 py-1">
                    <span className="font-semibold text-emerald-800 dark:text-emerald-300 font-mono">Shared Verification Code: {user?.partner_code || dispatchedPartnerCode || 'BUMP-918237'}</span>
                  </div>
                  <p className="text-[10px] text-zinc-400 mt-1">Both you and your partner have been notified. Your partner can log in using their email and this code on any device!</p>
                </div>
              </div>
            )}
            
            {/* Countdown / Visual stage progress */}
            <div className={`p-6 rounded-2xl border text-center relative overflow-hidden ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-gradient-to-br from-rose-50/50 via-amber-50/30 to-white border-slate-200'}`}>
              <div className="absolute top-0 right-0 w-32 h-32 bg-amber-200/20 rounded-full blur-2xl" />
              <div className="absolute bottom-0 left-0 w-32 h-32 bg-rose-200/20 rounded-full blur-2xl" />
              
              <h2 className="text-base font-bold text-rose-500 flex items-center justify-center space-x-1">
                <span>Welcome back, {user?.display_name || 'Mama Bear'}</span>
                <Sparkles className="w-4 h-4 text-amber-500 fill-amber-500" />
              </h2>
              <div className="my-4">
                <span className="text-5xl font-extrabold tracking-tight text-slate-800 dark:text-zinc-100">Week 25</span>
                <span className="text-xl font-medium text-slate-500 dark:text-zinc-400"> / 40</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-md mx-auto">
                Estimated baby birth in <strong>15 weeks (Approx {user?.due_date || 'October 16, 2026'})</strong>. You are safely progressing inside your second trimester!
              </p>

              {/* Progress bar */}
              <div className="w-full bg-slate-200 dark:bg-zinc-800 h-2 rounded-full mt-4 max-w-md mx-auto overflow-hidden">
                <div className="bg-gradient-to-r from-rose-500 to-amber-500 h-full rounded-full" style={{ width: '62%' }} />
              </div>

              {/* Weather & Climate AQI Companion Widget (AI-5) */}
              <div className="mt-5 pt-4 border-t border-slate-200/60 dark:border-zinc-800/60 grid grid-cols-2 gap-3 text-left">
                <div className="p-3 rounded-xl bg-slate-100/60 dark:bg-zinc-800/40">
                  <div className="flex items-center space-x-1.5 text-xs text-zinc-500 mb-1">
                    <Sun className="w-4 h-4 text-amber-500" />
                    <span>Hydration Climate Indicator</span>
                  </div>
                  <p className="text-sm font-semibold">{tempCelsius}°C - Hot Index</p>
                  <p className="text-[11px] text-zinc-500 leading-tight mt-0.5">Hydration target automatically increased to 3.0 Liters to protect placental fluids.</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-100/60 dark:bg-zinc-800/40">
                  <div className="flex items-center space-x-1.5 text-xs text-zinc-500 mb-1">
                    <Activity className="w-4 h-4 text-emerald-500" />
                    <span>Local Air Quality Index</span>
                  </div>
                  <p className={`text-sm font-bold ${getAqiGuidance(aqiLevel).color}`}>{aqiLevel} AQI - {getAqiGuidance(aqiLevel).label}</p>
                  <p className="text-[11px] text-zinc-500 leading-tight mt-0.5">{getAqiGuidance(aqiLevel).advice}</p>
                </div>
              </div>
            </div>

            {/* QUICK HEALTH LOGGING FORM (Vitals Input) */}
            <div className={`p-5 rounded-2xl border ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200'}`}>
              <h3 className="font-bold text-sm mb-3 flex items-center space-x-2 text-rose-500">
                <Activity className="w-4 h-4" />
                <span>Quick Health Log Tracker</span>
              </h3>
              <form onSubmit={handleAddLog} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-500 mb-1">Vital Metric</label>
                  <select 
                    value={logType} 
                    onChange={e => setLogType(e.target.value as any)}
                    className={`w-full p-2 text-xs rounded-lg border ${theme === 'dark' ? 'bg-zinc-800 border-zinc-700 text-white' : 'bg-slate-50 border-slate-200'}`}
                  >
                    <option value="water_ml">Water Intake (ml)</option>
                    <option value="bp_systolic">Systolic Blood Pressure (mmHg)</option>
                    <option value="bp_diastolic">Diastolic Blood Pressure (mmHg)</option>
                    <option value="weight">Body Weight (kg)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-500 mb-1">Recorded Value</label>
                  <div className="relative">
                    <input 
                      type="number" 
                      value={logValue} 
                      onChange={e => setLogValue(e.target.value)}
                      placeholder="e.g. 250 or 120"
                      className={`w-full p-2 text-xs rounded-lg border ${theme === 'dark' ? 'bg-zinc-800 border-zinc-700 text-white' : 'bg-slate-50 border-slate-200'}`}
                      required 
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-500 mb-1">Notes / Discomforts</label>
                  <div className="flex space-x-2">
                    <input 
                      type="text" 
                      value={logNotes} 
                      onChange={e => setLogNotes(e.target.value)}
                      placeholder="e.g. feeling slightly tired"
                      className={`w-full p-2 text-xs rounded-lg border flex-1 ${theme === 'dark' ? 'bg-zinc-800 border-zinc-700 text-white' : 'bg-slate-50 border-slate-200'}`}
                    />
                    <button 
                      type="submit" 
                      className="bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs px-4 rounded-lg transition"
                    >
                      Save
                    </button>
                  </div>
                </div>
              </form>

              {/* Alert thresholds reference display */}
              <p className="text-[10px] text-amber-600 mt-2 flex items-center space-x-1 bg-amber-50 dark:bg-zinc-800 p-2 rounded-lg border border-amber-100 dark:border-zinc-700">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Automatic safety monitors will initiate immediate Emergency alerts if Systolic BP exceeds 160 or Diastolic exceeds 110.</span>
              </p>
            </div>

            {/* CHAT PREVIEW BANNER */}
            <div 
              onClick={() => setActiveTab('chat')} 
              className="p-4 rounded-2xl bg-gradient-to-r from-rose-500 to-pink-600 text-white flex items-center justify-between cursor-pointer hover:shadow-lg transition group"
            >
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-white/20 rounded-xl">
                  <Sparkles className="w-6 h-6 animate-pulse" />
                </div>
                <div>
                  <h4 className="font-bold text-sm">Empathetic Digital Doula - "BumpChat"</h4>
                  <p className="text-xs text-rose-100">Ask about pregnancy symptoms, local food properties, or delivery planning.</p>
                </div>
              </div>
              <Compass className="w-5 h-5 opacity-80 group-hover:translate-x-1 transition" />
            </div>

            {/* THREE COLUMN GRID - RECENT VITALS TRENDS, LOCAL FOODS, UPCOMING REMINDERS */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              
              {/* Vitals Trends Graph / List */}
              <div className={`p-4 rounded-2xl border ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200'}`}>
                <h3 className="font-bold text-xs text-rose-500 uppercase tracking-wider mb-3 flex items-center justify-between">
                  <span>Recent Maternal Vitals</span>
                  <Activity className="w-3.5 h-3.5" />
                </h3>
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {healthLogs.length === 0 ? (
                    <p className="text-xs text-zinc-400">No vitals logged yet.</p>
                  ) : (
                    healthLogs.slice(0, 6).map((log: any) => (
                      <div key={log.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-zinc-800 flex justify-between items-center text-xs">
                        <div>
                          <p className="font-semibold capitalize text-slate-700 dark:text-zinc-200">
                            {log.log_type.replace('_', ' ')}
                          </p>
                          <span className="text-[10px] text-zinc-400">{new Date(log.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                        </div>
                        <div className="text-right">
                          <span className="font-bold text-rose-500 text-sm">{log.value}</span>
                          <span className="text-[10px] block text-zinc-400 truncate max-w-[100px]">{log.notes || ''}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Local foods & Nutrition Safety Planner (F1) */}
              <div className={`p-4 rounded-2xl border ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200'}`}>
                <h3 className="font-bold text-xs text-rose-500 uppercase tracking-wider mb-3 flex items-center justify-between">
                  <span>Local Nutrition & Fruits</span>
                  <Compass className="w-3.5 h-3.5" />
                </h3>
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {localFoods.slice(0, 3).map((food: any) => (
                    <div key={food.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-zinc-800 space-y-1.5 text-xs">
                      <div className="flex justify-between items-center">
                        <strong className="text-slate-800 dark:text-zinc-200">{food.name}</strong>
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">Trimester safe</span>
                      </div>
                      <p className="text-[11px] text-zinc-500 leading-tight">{food.nutritional_benefits}</p>
                      
                      <button 
                        onClick={() => handleExplainFood(food)}
                        disabled={explainingFoodId === food.id}
                        className="w-full mt-1.5 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-[10px] transition flex items-center justify-center space-x-1"
                      >
                        {explainingFoodId === food.id ? (
                          <>
                            <RefreshCw className="w-3 h-3 animate-spin" />
                            <span>Asking Doula...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3 h-3 text-amber-500 fill-amber-500" />
                            <span>Ask AI Safety Explanation</span>
                          </>
                        )}
                      </button>

                      {explainingFoodId === food.id && (
                        <div className="mt-1 p-2 bg-rose-50 dark:bg-rose-950/20 text-[10px] leading-relaxed text-rose-900 rounded-lg animate-pulse border border-rose-100 dark:border-rose-900">
                          Fetching real-time Google Gemini analytical breakdown...
                        </div>
                      )}

                      {foodExplanation && explainingFoodId !== food.id && (
                        <div className="mt-1 p-2 bg-rose-50 dark:bg-rose-950/20 text-[11px] leading-relaxed text-rose-900 dark:text-rose-200 rounded-lg border border-rose-100 dark:border-rose-900 max-h-40 overflow-y-auto">
                          {foodExplanation}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Vaccine Schedules (F5 + Cron Reminder Simulation) */}
              <div className={`p-4 rounded-2xl border ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200'}`}>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-bold text-xs text-rose-500 uppercase tracking-wider flex items-center space-x-1">
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>Immunization Schedule</span>
                  </h3>
                  <button 
                    onClick={handleTriggerVaccineCron}
                    disabled={triggeringCron}
                    className="px-2 py-0.5 rounded bg-rose-100 hover:bg-rose-200 text-[10px] font-bold text-rose-800 transition flex items-center space-x-1"
                    title="Simulate scheduled 6 AM scan for upcoming vaccines"
                  >
                    <RefreshCw className={`w-3 h-3 ${triggeringCron ? 'animate-spin' : ''}`} />
                    <span>Cron Scan</span>
                  </button>
                </div>

                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {vaccines.length === 0 ? (
                    <p className="text-xs text-zinc-400">No regional vaccines found.</p>
                  ) : (
                    vaccines.map((v: any) => (
                      <div key={v.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-zinc-800 space-y-1 text-xs">
                        <div className="flex justify-between items-center">
                          <strong className="text-slate-800 dark:text-zinc-200 text-[11px] truncate max-w-[120px]">{v.vaccine_name}</strong>
                          <span className="text-[10px] text-rose-600 font-bold bg-rose-50 dark:bg-rose-950 px-1 rounded">Week {v.due_week}</span>
                        </div>
                        <p className="text-[10px] text-zinc-500 leading-tight">{v.description}</p>
                        <p className="text-[10px] text-emerald-600 font-medium">Prevents: {v.disease_prevented}</p>
                      </div>
                    ))
                  )}
                </div>

                {vaccineCronOutput && (
                  <div className="mt-2 p-2 bg-amber-50 dark:bg-zinc-800 text-[10px] text-amber-900 dark:text-amber-200 border border-amber-200 rounded-lg">
                    <p className="font-bold">📅 Cron Check Results:</p>
                    <p>{vaccineCronOutput.summary}</p>
                    <p className="text-[9px] text-zinc-500 mt-1">{vaccineCronOutput.notificationsSent[0] || 'Next scan due tomorrow 6 AM.'}</p>
                  </div>
                )}
              </div>

            </div>

            {/* PRENATAL MEDITATION MUSIC SOUNDSCAPE & YOGA TIMER (AI-1) */}
            <div className={`p-5 rounded-2xl border relative overflow-hidden ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-rose-50/20 border-rose-100'}`}>
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center space-x-3.5">
                  <div className={`p-3 rounded-xl bg-rose-500 text-white ${yogaActive ? 'animate-spin' : ''}`}>
                    <Volume2 className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-slate-800 dark:text-zinc-100">AI-Powered Guided Breathing & Yoga toolkit</h4>
                    <p className="text-xs text-zinc-500">Soft ambient rain sounds & fetal pulse rhythm to decrease anxiety.</p>
                  </div>
                </div>

                <div className="flex items-center space-x-2 w-full sm:w-auto justify-end">
                  <button 
                    onClick={handleToggleYoga} 
                    className={`px-4 py-1.5 rounded-xl font-bold text-xs transition ${yogaActive ? 'bg-amber-500 hover:bg-amber-600 text-white' : 'bg-rose-500 hover:bg-rose-600 text-white'}`}
                  >
                    {yogaActive ? 'Pause Soundscape' : 'Start Soundscape'}
                  </button>
                </div>
              </div>

              {yogaActive && (
                <div className="mt-4 space-y-2">
                  <div className="flex justify-between items-center text-xs">
                    <span className="animate-pulse text-rose-500 flex items-center space-x-1 font-semibold">
                      <span>●</span> <span>Synchronized Diaphragmatic Breath loop active</span>
                    </span>
                    <span className="text-zinc-400">Progress: {yogaProgress}%</span>
                  </div>
                  <div className="w-full bg-slate-200 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-rose-500 h-full rounded-full transition-all duration-300" style={{ width: `${yogaProgress}%` }} />
                  </div>
                  <p className="text-[10px] text-center text-zinc-400 italic">"Inhale slowly for 4 seconds... hold for 4 seconds... exhale for 4 seconds..."</p>
                </div>
              )}
            </div>

            {/* EMERGENCY CONTACTS LIST */}
            <div className={`p-5 rounded-2xl border ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200'}`}>
              <h3 className="font-bold text-sm mb-3 text-slate-800 dark:text-zinc-100 flex items-center justify-between">
                <span>Emergency Support Contacts</span>
                <span className="text-xs font-normal text-rose-500">Notified immediately on vital flags</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {emergencyContacts.map((c: any) => (
                  <div key={c.id} className="p-3 rounded-xl border border-dashed border-slate-200 dark:border-zinc-800 flex justify-between items-center">
                    <div>
                      <p className="font-bold text-slate-800 dark:text-zinc-200">
                        {c.name} {c.is_primary && <span className="ml-1 text-[9px] bg-red-100 text-red-800 px-1.5 py-0.5 rounded font-bold">Primary</span>}
                      </p>
                      <p className="text-[11px] capitalize text-rose-600 font-semibold">{c.contact_type}</p>
                      <p className="text-zinc-400 mt-0.5">{c.phone_number}</p>
                    </div>
                    <div className="text-right">
                      <a href={`tel:${c.phone_number}`} className="p-1.5 bg-rose-100 rounded-lg text-rose-600 hover:bg-rose-200 inline-block">
                        <Phone className="w-4 h-4" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>
        )}


        {/* ==================== TAB 2: HEALTH TIMELINE ==================== */}
        {activeTab === 'timeline' && (
          <div className="space-y-6">
            <div className={`p-6 rounded-2xl border text-center ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200'}`}>
              <h2 className="text-xl font-bold tracking-tight text-slate-800 dark:text-zinc-100">Maternal Health Log Chronology</h2>
              <p className="text-xs text-zinc-500 mt-1">Detailed history of vital parameters and predictive alert thresholds.</p>
            </div>

            <div className="relative pl-6 border-l-2 border-rose-300 dark:border-zinc-800 space-y-6">
              {healthLogs.length === 0 ? (
                <p className="text-xs text-zinc-400">No logs captured. Submit a log on the Home screen to populate this timeline!</p>
              ) : (
                healthLogs.map((log: any) => (
                  <div key={log.id} className="relative">
                    {/* Circle marker */}
                    <span className="absolute -left-[31px] top-1.5 w-4 h-4 rounded-full border-2 border-rose-400 bg-white dark:bg-zinc-900" />
                    
                    <div className={`p-4 rounded-xl border ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200'}`}>
                      <div className="flex justify-between items-start text-xs">
                        <div>
                          <span className="font-bold capitalize text-sm text-slate-800 dark:text-zinc-100">
                            {log.log_type.replace('_', ' ')}
                          </span>
                          <p className="text-[10px] text-zinc-400">{new Date(log.timestamp).toLocaleString()}</p>
                        </div>
                        <span className="text-base font-extrabold text-rose-600 bg-rose-50 dark:bg-rose-950 px-2 py-1 rounded-lg">
                          {log.value}
                        </span>
                      </div>
                      {log.notes && (
                        <p className="mt-2 text-xs text-zinc-500 leading-relaxed bg-slate-50 dark:bg-zinc-800/50 p-2 rounded">
                          {log.notes}
                        </p>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}


        {/* ==================== TAB 3: BUMPCHAT AI CO-PILOT ==================== */}
        {activeTab === 'chat' && (
          <div className={`flex flex-col h-[600px] rounded-2xl border overflow-hidden ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200 shadow-md'}`}>
            
            {/* Chat header */}
            <div className="p-4 border-b flex items-center justify-between bg-gradient-to-r from-rose-500 to-pink-500 text-white">
              <div className="flex items-center space-x-2">
                <div className="p-1.5 bg-white/20 rounded-lg">
                  <Sparkles className="w-5 h-5 animate-spin" />
                </div>
                <div>
                  <h3 className="font-bold text-sm">BumpSure Digital Doula</h3>
                  <span className="text-[10px] text-rose-100 block">Personalized, context-aware maternal guidance</span>
                </div>
              </div>

              {/* Language selection with small flag indicator */}
              <div className="flex items-center space-x-1 text-xs">
                <span className="text-amber-300">🗣️</span>
                <select 
                  value={chatLanguage} 
                  onChange={e => setChatLanguage(e.target.value)}
                  className="bg-white/10 text-white border border-white/20 rounded px-1 py-0.5 text-[11px] focus:outline-none"
                >
                  <option value="English" className="text-slate-800">English (🇺🇸)</option>
                  <option value="Yoruba" className="text-slate-800">Yoruba (🇳🇬)</option>
                  <option value="Hindi" className="text-slate-800">Hindi (🇮🇳)</option>
                  <option value="Swahili" className="text-slate-800">Swahili (🇰🇪)</option>
                  <option value="French" className="text-slate-800">French (🇫🇷)</option>
                </select>
              </div>
            </div>

            {/* Chat Messages flow */}
            <div className={`flex-1 p-4 overflow-y-auto space-y-4 text-xs ${theme === 'dark' ? 'bg-zinc-950' : 'bg-slate-50/50'}`}>
              
              {/* Dynamic Context Header reference to let the mother know the AI knows her */}
              <div className="p-3 bg-rose-50 dark:bg-rose-950/20 text-[10px] leading-relaxed text-rose-800 dark:text-rose-300 rounded-xl border border-rose-100 dark:border-rose-900/60 flex items-start space-x-2">
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">AI CONTEXT INJECTION ACTIVE:</p>
                  <p>Injected parameter: Week 25 Gestation, Country: {user?.country_code}, Last BP: {healthLogs.filter(l => l.log_type === 'bp_systolic')[0]?.value || '120'}/{healthLogs.filter(l => l.log_type === 'bp_diastolic')[0]?.value || '80'} mmHg, Language: {chatLanguage}.</p>
                </div>
              </div>

              {messages.map((msg: any) => (
                <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`p-3 rounded-2xl max-w-[80%] space-y-1.5 ${msg.role === 'user' ? 'bg-rose-500 text-white rounded-br-none' : 'bg-white dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 rounded-bl-none border border-slate-200/60 dark:border-zinc-700/60 shadow-sm'}`}>
                    <p className="leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                    <span className={`text-[9px] block text-right ${msg.role === 'user' ? 'text-rose-100' : 'text-zinc-400'}`}>
                      {new Date(msg.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                    </span>
                  </div>
                </div>
              ))}
              
              {isSendingMsg && (
                <div className="flex justify-start">
                  <div className="p-3 rounded-2xl bg-white dark:bg-zinc-800 rounded-bl-none border shadow-sm flex items-center space-x-2 text-zinc-400">
                    <RefreshCw className="w-4 h-4 animate-spin text-rose-500" />
                    <span>BumpSure AI Doula is generating empathetic guidance...</span>
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>

            {/* Chat inputs */}
            <form onSubmit={handleSendChatMessage} className={`p-3 border-t flex items-center space-x-2 ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white'}`}>
              <input 
                type="text" 
                value={chatInput} 
                onChange={e => setChatInput(e.target.value)}
                placeholder="Ask about sudden swelling, safe herbal teas, or hydration index..."
                className={`flex-1 p-2 text-xs rounded-xl border focus:outline-none focus:ring-1 focus:ring-rose-500 ${theme === 'dark' ? 'bg-zinc-800 border-zinc-700 text-white' : 'bg-slate-50 border-slate-200'}`}
                required 
              />
              <button 
                type="submit" 
                disabled={isSendingMsg}
                className="p-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white transition shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}


        {/* ==================== TAB 4: ESSENTIAL TOOLS BOX ==================== */}
        {activeTab === 'tools' && (
          <div className="space-y-6">
            
            <div className={`p-6 rounded-2xl border text-center ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200'}`}>
              <h2 className="text-xl font-bold tracking-tight text-slate-800 dark:text-zinc-100">Maternal & Infant Safety Toolkit</h2>
              <p className="text-xs text-zinc-500 mt-1">13 Essential parameters for predictive safety, community care, and clinical guidance.</p>
            </div>

            {/* TOOLS SELECTOR ACCORDION / LIST */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              
              {/* F1: AI Meal & Nutrition Planner */}
              <div 
                onClick={() => setActiveTool(activeTool === 'meal' ? null : 'meal')}
                className={`p-4 rounded-xl border cursor-pointer hover:border-rose-500 transition-all ${activeTool === 'meal' ? 'border-rose-500 bg-rose-500/5' : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'}`}
              >
                <div className="flex items-center space-x-2.5">
                  <div className="p-2 bg-amber-100 text-amber-700 rounded-lg">
                    <Compass className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-xs text-slate-800 dark:text-zinc-100">F1: AI Meal & Nutrition Planner</h3>
                    <p className="text-[10px] text-zinc-400">Trimester safe local fruits & customized weekly diet plans.</p>
                  </div>
                </div>
                
                {activeTool === 'meal' && (
                  <div className="mt-4 p-3 bg-white dark:bg-zinc-800 rounded-lg text-xs space-y-3 cursor-default" onClick={e => e.stopPropagation()}>
                    <div className="flex items-center space-x-2">
                      <span className="font-semibold text-zinc-500">Trimester Stage:</span>
                      {[1, 2, 3].map(t => (
                        <button 
                          key={t} 
                          onClick={() => setSelectedTrimester(t)} 
                          className={`px-2.5 py-1 rounded text-xs font-bold transition ${selectedTrimester === t ? 'bg-rose-500 text-white' : 'bg-slate-100 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300'}`}
                        >
                          Trimester {t}
                        </button>
                      ))}
                    </div>
                    <button 
                      onClick={handleGenerateMealPlan}
                      className="w-full py-1.5 rounded bg-rose-500 text-white font-bold text-xs hover:bg-rose-600 transition"
                    >
                      Generate Trimester Plan with Local Produce
                    </button>
                    {mealPlanOutput && (
                      <div className="p-3 bg-slate-50 dark:bg-zinc-900 rounded border text-xs leading-relaxed max-h-60 overflow-y-auto whitespace-pre-wrap">
                        {mealPlanOutput}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* F2: Smart Kick Alerts (Predictive baselines) */}
              <div 
                onClick={() => setActiveTool(activeTool === 'kick' ? null : 'kick')}
                className={`p-4 rounded-xl border cursor-pointer hover:border-rose-500 transition-all ${activeTool === 'kick' ? 'border-rose-500 bg-rose-500/5' : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'}`}
              >
                <div className="flex items-center space-x-2.5">
                  <div className="p-2 bg-rose-100 text-rose-700 rounded-lg">
                    <Activity className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-xs text-slate-800 dark:text-zinc-100">F2: Predictive Fetal Movement (Kicks)</h3>
                    <p className="text-[10px] text-zinc-400">Lightweight statistical model checking deviation &gt; 2 SDs.</p>
                  </div>
                </div>
                
                {activeTool === 'kick' && (
                  <div className="mt-4 p-3 bg-white dark:bg-zinc-800 rounded-lg text-xs space-y-3 cursor-default" onClick={e => e.stopPropagation()}>
                    {kickSession.active ? (
                      <div className="text-center p-3 bg-rose-50 dark:bg-zinc-900 rounded border space-y-2">
                        <p className="text-xs text-zinc-500">Live kick window tracking (30 minutes baseline limit)...</p>
                        <p className="text-4xl font-extrabold text-rose-600">{kickSession.kicks}</p>
                        <button 
                          onClick={handleRecordKick} 
                          className="px-6 py-2.5 rounded-full bg-rose-500 hover:bg-rose-600 text-white font-bold text-sm shadow-md animate-bounce"
                        >
                          Record Baby Movement 👶
                        </button>
                        <div className="pt-2">
                          <button 
                            onClick={handleEndKickSession} 
                            className="px-3 py-1 bg-zinc-800 hover:bg-zinc-700 text-white rounded text-xs transition"
                          >
                            Save & Calculate Baseline
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <p className="text-[11px] text-zinc-500">Smart Kick Tracker will compare your session total to your previous 5 sessions. If baby movement falls more than 2 standard deviations below mean, emergency emails/SMS automatically alert your care circle.</p>
                        <button 
                          onClick={handleStartKickSession} 
                          className="w-full py-1.5 rounded bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs transition"
                        >
                          Start Live 30-min Fetal Kick Check
                        </button>
                      </div>
                    )}

                    {kickResult && (
                      <div className="p-2.5 bg-slate-50 dark:bg-zinc-900 border rounded text-xs space-y-1">
                        <p className="font-bold text-rose-600">Session Analysis Completed:</p>
                        <p>Total recorded: <strong>{kickResult.pattern.total_kicks} movements</strong>.</p>
                        <p>Historical Baseline Average: {kickResult.historicalAverage} kicks.</p>
                        <p className={kickResult.alert_triggered ? "text-red-600 font-bold" : "text-emerald-600 font-bold"}>
                          {kickResult.alert_triggered ? "⚠️ CRITICAL DEVIATION DETECTED! Emergency alerts fired." : "✅ Kick frequencies within safe deviation intervals."}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* F3: Telemedicine Directory */}
              <div 
                onClick={() => setActiveTool(activeTool === 'tele' ? null : 'tele')}
                className={`p-4 rounded-xl border cursor-pointer hover:border-rose-500 transition-all ${activeTool === 'tele' ? 'border-rose-500 bg-rose-500/5' : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'}`}
              >
                <div className="flex items-center space-x-2.5">
                  <div className="p-2 bg-emerald-100 text-emerald-700 rounded-lg">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-xs text-slate-800 dark:text-zinc-100">F3: Telemedicine Specialists</h3>
                    <p className="text-[10px] text-zinc-400">One-tap direct maternal consult video lines with OB-GYNs & midwives.</p>
                  </div>
                </div>
                
                {activeTool === 'tele' && (
                  <div className="mt-4 p-3 bg-white dark:bg-zinc-800 rounded-lg text-xs space-y-2 cursor-default" onClick={e => e.stopPropagation()}>
                    <p className="text-[11px] text-zinc-500">Instant video consultations with verified midwives and clinical staff:</p>
                    
                    <div className="space-y-2">
                      {[
                        { name: 'Dr. Rebecca Smith', spec: 'OB-GYN Specialist', avail: 'Online in your timezone' },
                        { name: 'Midwife Amina Bello', spec: 'Licensed Nurse Midwife', avail: 'Online - Natural Delivery Focus' },
                        { name: 'Dr. Priya Kumar', spec: 'Lactation Consultant', avail: 'Available for lactation support' }
                      ].map((spec, i) => (
                        <div key={i} className="p-2 border rounded-lg flex justify-between items-center bg-slate-50 dark:bg-zinc-900">
                          <div>
                            <strong className="block text-slate-800 dark:text-zinc-200">{spec.name}</strong>
                            <span className="text-[10px] text-zinc-500">{spec.spec} ({spec.avail})</span>
                          </div>
                          <button 
                            onClick={() => handleStartTeleconsult(spec)}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-bold text-[10px] transition"
                          >
                            Start Consultation
                          </button>
                        </div>
                      ))}
                    </div>

                    {showTeleConsult && (
                      <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
                        <div className="bg-zinc-900 text-white p-5 rounded-2xl max-w-sm w-full text-center space-y-4 shadow-xl">
                          <p className="text-emerald-500 font-bold animate-pulse text-xs">🔴 SECURE ENCRYPTED CONSULTATION ACTIVE</p>
                          <div className="w-20 h-20 rounded-full bg-zinc-800 border-2 border-emerald-500 mx-auto flex items-center justify-center text-xl font-bold">
                            {showTeleConsult.name.split(' ')[1][0]}
                          </div>
                          <div>
                            <h4 className="font-bold">{showTeleConsult.name}</h4>
                            <p className="text-xs text-zinc-400">{showTeleConsult.spec}</p>
                          </div>
                          <p className="font-mono text-sm text-zinc-500">Connected: {teleconsultTimer}s remaining...</p>
                          <div className="p-3 bg-zinc-800 rounded text-[11px] text-zinc-300 italic">
                            "Remember to stay hydrated and note down any uterine pressure."
                          </div>
                          <button 
                            onClick={handleCloseTeleconsult}
                            className="w-full py-1.5 rounded-lg bg-red-600 text-white font-bold hover:bg-red-700 transition"
                          >
                            Terminate Secure Consultation
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* F4: Birth Partner Labor Broadcast */}
              <div 
                onClick={() => setActiveTool(activeTool === 'labor' ? null : 'labor')}
                className={`p-4 rounded-xl border cursor-pointer hover:border-rose-500 transition-all ${activeTool === 'labor' ? 'border-rose-500 bg-rose-500/5' : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'}`}
              >
                <div className="flex items-center space-x-2.5">
                  <div className="p-2 bg-rose-100 text-rose-700 rounded-lg">
                    <Navigation className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-xs text-slate-800 dark:text-zinc-100">F4: Birth Partner Live Broadcast</h3>
                    <p className="text-[10px] text-zinc-400">Share contraction timing & GPS coordinates in real-time.</p>
                  </div>
                </div>
                
                {activeTool === 'labor' && (
                  <div className="mt-4 p-3 bg-white dark:bg-zinc-800 rounded-lg text-xs space-y-3 cursor-default" onClick={e => e.stopPropagation()}>
                    <p className="text-[11px] text-zinc-500">Provide live broadcast links to your husband, hospital, and doctor when active labor initiates. They will see real-time contraction waves & precise location telemetry.</p>
                    
                    {!broadcastActive ? (
                      <button 
                        onClick={handleStartBroadcast}
                        className="w-full py-1.5 rounded bg-red-600 hover:bg-red-700 text-white font-bold transition flex items-center justify-center space-x-1"
                      >
                        <ShieldAlert className="w-4 h-4" />
                        <span>I Think I'm in Labor - Start Broadcast</span>
                      </button>
                    ) : (
                      <div className="space-y-3 p-3 bg-red-50 dark:bg-zinc-900 rounded border">
                        <div className="flex justify-between items-center text-[10px] text-red-700 dark:text-red-400 font-bold animate-pulse">
                          <span>● BROADCASTING LIVE TIMELINE</span>
                          <span>ETA: {broadcastData?.eta_arrival || 'Analyzing contractions...'}</span>
                        </div>
                        <p className="text-[10px] text-zinc-500">Secured web-address link: <strong>https://bumpsure.live/share/{broadcastData?.id}</strong></p>
                        
                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <label className="block text-[9px] text-zinc-500">Contr Duration (s)</label>
                            <input 
                              type="number" 
                              value={contrDuration} 
                              onChange={e => setContrDuration(e.target.value)}
                              className="w-full p-1 border rounded" 
                            />
                          </div>
                          <div>
                            <label className="block text-[9px] text-zinc-500">Frequency (mins)</label>
                            <input 
                              type="number" 
                              value={contrFrequency} 
                              onChange={e => setContrFrequency(e.target.value)}
                              className="w-full p-1 border rounded" 
                            />
                          </div>
                          <div>
                            <label className="block text-[9px] text-zinc-500">Cervical Dilation (cm)</label>
                            <input 
                              type="number" 
                              value={dilationCm} 
                              onChange={e => setDilationCm(e.target.value)}
                              className="w-full p-1 border rounded" 
                            />
                          </div>
                        </div>

                        <button 
                          onClick={handleUpdateBroadcast}
                          className="w-full py-1 bg-zinc-800 text-white rounded hover:bg-zinc-700 font-bold transition text-[11px]"
                        >
                          Submit Contraction Interval Update
                        </button>

                        <button 
                          onClick={() => { setBroadcastActive(false); setBroadcastData(null); }}
                          className="w-full py-1 bg-white border text-red-600 rounded hover:bg-zinc-100 transition text-[10px]"
                        >
                          Stop Sharing Labor Link
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* F5: Postpartum Mental Health AI Circles */}
              <div 
                onClick={() => setActiveTool(activeTool === 'circle' ? null : 'circle')}
                className={`p-4 rounded-xl border cursor-pointer hover:border-rose-500 transition-all ${activeTool === 'circle' ? 'border-rose-500 bg-rose-500/5' : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'}`}
              >
                <div className="flex items-center space-x-2.5">
                  <div className="p-2 bg-rose-100 text-rose-700 rounded-lg">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-xs text-slate-800 dark:text-zinc-100">F5: Mental Health AI Circles</h3>
                    <p className="text-[10px] text-zinc-400">Anonymous peer support group monitored for distress indicators.</p>
                  </div>
                </div>
                
                {activeTool === 'circle' && (
                  <div className="mt-4 p-3 bg-white dark:bg-zinc-800 rounded-lg text-xs space-y-3 cursor-default" onClick={e => e.stopPropagation()}>
                    <p className="text-[11px] text-zinc-500">AI-moderated space for postpartum mothers. Share thoughts freely and anonymously.</p>
                    
                    <div className="space-y-2 max-h-40 overflow-y-auto p-2 bg-slate-50 dark:bg-zinc-900 rounded border">
                      {circleMessages.map((cm: any) => (
                        <div key={cm.id} className="text-[11px] border-b pb-1.5 last:border-0 last:pb-0">
                          <div className="flex justify-between font-bold text-rose-500 text-[10px]">
                            <span>{cm.user}</span>
                            <span className="text-zinc-400 font-normal">{cm.time}</span>
                          </div>
                          <p className="text-slate-700 dark:text-zinc-300 mt-0.5 leading-snug">{cm.text}</p>
                        </div>
                      ))}
                    </div>

                    <div className="flex space-x-2">
                      <input 
                        type="text" 
                        value={circleInput} 
                        onChange={e => setCircleInput(e.target.value)}
                        placeholder="Share your feelings (e.g. very exhausted, need advice...)"
                        className="flex-1 p-2 border rounded-lg text-xs" 
                      />
                      <button 
                        onClick={handleSendCircleMsg}
                        className="px-3 bg-rose-500 text-white rounded-lg font-bold hover:bg-rose-600 transition"
                      >
                        Send
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* F6: Wearable Health Sync */}
              <div 
                onClick={() => setActiveTool(activeTool === 'wear' ? null : 'wear')}
                className={`p-4 rounded-xl border cursor-pointer hover:border-rose-500 transition-all ${activeTool === 'wear' ? 'border-rose-500 bg-rose-500/5' : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'}`}
              >
                <div className="flex items-center space-x-2.5">
                  <div className="p-2 bg-amber-100 text-amber-700 rounded-lg">
                    <Activity className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-xs text-slate-800 dark:text-zinc-100">F6: Wearable Health Sync</h3>
                    <p className="text-[10px] text-zinc-400">Sync heart rate, steps, and sleep indices to update guidance.</p>
                  </div>
                </div>
                
                {activeTool === 'wear' && (
                  <div className="mt-4 p-3 bg-white dark:bg-zinc-800 rounded-lg text-xs space-y-3 cursor-default" onClick={e => e.stopPropagation()}>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <label className="block text-[10px] text-zinc-500">Heart Rate Var. (ms)</label>
                        <input 
                          type="number" 
                          value={wearableData.heartRateVariability} 
                          onChange={e => setWearableData({...wearableData, heartRateVariability: Number(e.target.value)})}
                          className="w-full p-1 border rounded" 
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-zinc-500">Sleep Duration (hrs)</label>
                        <input 
                          type="number" 
                          value={wearableData.sleepHours} 
                          onChange={e => setWearableData({...wearableData, sleepHours: Number(e.target.value)})}
                          className="w-full p-1 border rounded" 
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-zinc-500">Daily Steps</label>
                        <input 
                          type="number" 
                          value={wearableData.steps} 
                          onChange={e => setWearableData({...wearableData, steps: Number(e.target.value)})}
                          className="w-full p-1 border rounded" 
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-zinc-500">Sleep Quality (%)</label>
                        <input 
                          type="number" 
                          value={wearableData.sleepQuality} 
                          onChange={e => setWearableData({...wearableData, sleepQuality: Number(e.target.value)})}
                          className="w-full p-1 border rounded" 
                        />
                      </div>
                    </div>

                    <button 
                      onClick={handleWearableSync}
                      className="w-full py-1.5 rounded bg-amber-500 hover:bg-amber-600 text-white font-bold transition"
                    >
                      Sync Device Telemetry Data
                    </button>

                    {wearableSynced && (
                      <div className="p-2.5 bg-slate-50 dark:bg-zinc-900 border rounded text-[11px] space-y-1.5">
                        <p className="font-bold text-amber-600">📊 Real-Time Calibration completed:</p>
                        <p>💧 **Updated Daily Water Target**: {wearableSynced.waterTargetMl} ml</p>
                        <p>🧘 **Rest Guide**: {wearableSynced.restRecommendation}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* F7: Smart Birth Bag Checklist Generator */}
              <div 
                onClick={() => setActiveTool(activeTool === 'checklist' ? null : 'checklist')}
                className={`p-4 rounded-xl border cursor-pointer hover:border-rose-500 transition-all ${activeTool === 'checklist' ? 'border-rose-500 bg-rose-500/5' : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'}`}
              >
                <div className="flex items-center space-x-2.5">
                  <div className="p-2 bg-rose-100 text-rose-700 rounded-lg">
                    <ClipboardList className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-xs text-slate-800 dark:text-zinc-100">F7: Hospital Bag Checklist</h3>
                    <p className="text-[10px] text-zinc-400">Climate, hospital tier, and birth style specific checklists.</p>
                  </div>
                </div>
                
                {activeTool === 'checklist' && (
                  <div className="mt-4 p-3 bg-white dark:bg-zinc-800 rounded-lg text-xs space-y-3 cursor-default" onClick={e => e.stopPropagation()}>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[9px] text-zinc-500">Local Climate</label>
                        <select 
                          value={checklistClimate} 
                          onChange={e => setChecklistClimate(e.target.value as any)}
                          className="w-full p-1 border rounded text-[10px]"
                        >
                          <option value="hot">Hot / Equatorial</option>
                          <option value="cold">Temperate / Cold</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[9px] text-zinc-500">Hospital Tier</label>
                        <select 
                          value={checklistHospital} 
                          onChange={e => setChecklistHospital(e.target.value as any)}
                          className="w-full p-1 border rounded text-[10px]"
                        >
                          <option value="private">Private Suite</option>
                          <option value="public">Public / Rural Health</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[9px] text-zinc-500">Birth Style</label>
                        <select 
                          value={checklistBirthPlan} 
                          onChange={e => setChecklistBirthPlan(e.target.value as any)}
                          className="w-full p-1 border rounded text-[10px]"
                        >
                          <option value="water">Water Birth</option>
                          <option value="epidural">Epidural Suite</option>
                        </select>
                      </div>
                    </div>

                    <button 
                      onClick={handleGenerateChecklist}
                      className="w-full py-1.5 rounded bg-rose-500 text-white font-bold transition"
                    >
                      Generate Tailored Checklist
                    </button>

                    {checklistItems.length > 0 && (
                      <div className="space-y-1.5 max-h-48 overflow-y-auto p-2 bg-slate-50 dark:bg-zinc-900 rounded border">
                        {checklistItems.map(item => (
                          <label key={item.id} className="flex items-start space-x-2 p-1 text-[11px] hover:bg-slate-100 cursor-pointer">
                            <input 
                              type="checkbox" 
                              checked={item.done} 
                              onChange={() => toggleChecklistItem(item.id)}
                              className="mt-0.5 rounded border-slate-300 text-rose-600 focus:ring-rose-500" 
                            />
                            <div>
                              <span className={item.done ? "line-through text-zinc-400" : "text-slate-800 dark:text-zinc-200"}>{item.text}</span>
                              <span className="block text-[9px] text-zinc-400 font-medium capitalize">[{item.category}]</span>
                            </div>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* F8: Global Legal & Maternity Leave Rights Guide */}
              <div 
                onClick={() => setActiveTool(activeTool === 'rights' ? null : 'rights')}
                className={`p-4 rounded-xl border cursor-pointer hover:border-rose-500 transition-all ${activeTool === 'rights' ? 'border-rose-500 bg-rose-500/5' : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'}`}
              >
                <div className="flex items-center space-x-2.5">
                  <div className="p-2 bg-rose-100 text-rose-700 rounded-lg">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-xs text-slate-800 dark:text-zinc-100">F8: Legal Maternity Leave Rights</h3>
                    <p className="text-[10px] text-zinc-400">PDF generator & country guides for insurance & registration steps.</p>
                  </div>
                </div>
                
                {activeTool === 'rights' && (
                  <div className="mt-4 p-3 bg-white dark:bg-zinc-800 rounded-lg text-xs space-y-3 cursor-default" onClick={e => e.stopPropagation()}>
                    <div>
                      <label className="block text-[10px] text-zinc-500 mb-1">Select Country Guidelines:</label>
                      <select 
                        value={selectedRightsCountry} 
                        onChange={e => setSelectedRightsCountry(e.target.value)}
                        className="w-full p-2 border rounded text-xs"
                      >
                        <option value="NG">Nigeria (12 weeks fully paid, National Health Insurance)</option>
                        <option value="US">United States (FMLA 12 weeks unpaid security, local state limits)</option>
                        <option value="IN">India (26 weeks fully paid, Maternity Benefit Act)</option>
                        <option value="KE">Kenya (3 months fully paid leave, NHIF allowances)</option>
                      </select>
                    </div>

                    <button 
                      onClick={() => alert(`PDF Generated successfully via BumpSure PDFKit proxy. Simulated download completed for ${selectedRightsCountry} maternity guide.`)}
                      className="w-full py-1.5 rounded bg-rose-500 hover:bg-rose-600 text-white font-bold transition"
                    >
                      Download PDF Maternity Rights Guide
                    </button>

                    <div className="p-2.5 bg-slate-50 dark:bg-zinc-900 rounded border space-y-1">
                      <p className="font-bold">Summary of Rights ({selectedRightsCountry}):</p>
                      {selectedRightsCountry === 'NG' && (
                        <p className="text-[11px] text-zinc-500">Under section 54 of the Nigerian Labour Act, pregnant employees are entitled to 12 weeks of maternity leave with at least 50% of normal wages. Baby birth registration must be compiled with the National Population Commission within 60 days of birth.</p>
                      )}
                      {selectedRightsCountry === 'US' && (
                        <p className="text-[11px] text-zinc-500">The Family and Medical Leave Act (FMLA) secures up to 12 weeks of unpaid, job-protected leave. Some states like California offer Paid Family Leave (PFL) supporting up to 60-70% of weekly wages.</p>
                      )}
                      {selectedRightsCountry === 'IN' && (
                        <p className="text-[11px] text-zinc-500">Entitled to 26 weeks of fully paid maternity leave. Mandatory employer-sponsored crèche/nursery facilities must be made accessible within 500 meters if more than 50 employees exist.</p>
                      )}
                      {selectedRightsCountry === 'KE' && (
                        <p className="text-[11px] text-zinc-500">Female employees are entitled to 3 months fully paid maternity leave. Upon return, mothers possess the legal right to one hour of nursing breaks daily.</p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* AI-2: Genetic Risk Assessment */}
              <div 
                onClick={() => setActiveTool(activeTool === 'genetic' ? null : 'genetic')}
                className={`p-4 rounded-xl border cursor-pointer hover:border-rose-500 transition-all ${activeTool === 'genetic' ? 'border-rose-500 bg-rose-500/5' : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'}`}
              >
                <div className="flex items-center space-x-2.5">
                  <div className="p-2 bg-emerald-100 text-emerald-700 rounded-lg">
                    <CheckCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-xs text-slate-800 dark:text-zinc-100">AI-2: Genetic & Preeclampsia Screener</h3>
                    <p className="text-[10px] text-zinc-400">Assess family preconditions for gestational diabetes and blood pressure risks.</p>
                  </div>
                </div>
                
                {activeTool === 'genetic' && (
                  <div className="mt-4 p-3 bg-white dark:bg-zinc-800 rounded-lg text-xs space-y-3 cursor-default" onClick={e => e.stopPropagation()}>
                    <p className="text-[11px] text-zinc-500">Answer these quick questions regarding family pre-dispositions to compile a smart clinical scoring matrix:</p>
                    
                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <span>Family history of Diabetes / High blood sugar?</span>
                        <select 
                          value={geneticAnswers.diabetes} 
                          onChange={e => setGeneticAnswers({...geneticAnswers, diabetes: e.target.value})}
                          className="p-1 border rounded"
                        >
                          <option value="no">No</option>
                          <option value="yes">Yes</option>
                        </select>
                      </div>
                      <div className="flex justify-between items-center">
                        <span>Family history of Preeclampsia / hypertension?</span>
                        <select 
                          value={geneticAnswers.pressure} 
                          onChange={e => setGeneticAnswers({...geneticAnswers, pressure: e.target.value})}
                          className="p-1 border rounded"
                        >
                          <option value="no">No</option>
                          <option value="yes">Yes</option>
                        </select>
                      </div>
                      <div className="flex justify-between items-center">
                        <span>Previous premature / early births?</span>
                        <select 
                          value={geneticAnswers.early} 
                          onChange={e => setGeneticAnswers({...geneticAnswers, early: e.target.value})}
                          className="p-1 border rounded"
                        >
                          <option value="no">No</option>
                          <option value="yes">Yes</option>
                        </select>
                      </div>
                      <div className="flex justify-between items-center">
                        <span>Expecting multiples (twins / triplets)?</span>
                        <select 
                          value={geneticAnswers.multiple} 
                          onChange={e => setGeneticAnswers({...geneticAnswers, multiple: e.target.value})}
                          className="p-1 border rounded"
                        >
                          <option value="no">No</option>
                          <option value="yes">Yes</option>
                        </select>
                      </div>
                    </div>

                    <button 
                      onClick={handleEvaluateGenetic}
                      className="w-full py-1.5 rounded bg-rose-500 text-white font-bold transition"
                    >
                      Assess Risk Report
                    </button>

                    {geneticReport && (
                      <div className="p-2.5 bg-slate-50 dark:bg-zinc-900 rounded border space-y-1.5">
                        <div className="flex justify-between font-bold">
                          <span>Risk Score: {geneticReport.score}%</span>
                          <span className="text-rose-600">{geneticReport.tier}</span>
                        </div>
                        <p className="font-semibold text-zinc-500 text-[10px]">Caring Recommendations:</p>
                        <ul className="list-disc pl-4 space-y-1 text-zinc-500 leading-snug">
                          {geneticReport.recommendations.map((rec: string, idx: number) => (
                            <li key={idx}>{rec}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* AI-3: Baby Fruit Growth Visualizer */}
              <div 
                onClick={() => setActiveTool(activeTool === 'fruit' ? null : 'fruit')}
                className={`p-4 rounded-xl border cursor-pointer hover:border-rose-500 transition-all ${activeTool === 'fruit' ? 'border-rose-500 bg-rose-500/5' : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'}`}
              >
                <div className="flex items-center space-x-2.5">
                  <div className="p-2 bg-amber-100 text-amber-700 rounded-lg">
                    <Compass className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-xs text-slate-800 dark:text-zinc-100">AI-3: Indigenous Fruit Growth Tracker</h3>
                    <p className="text-[10px] text-zinc-400">Interactive tropical fruit comparisons (Mango, Star Apple, Ugu seed).</p>
                  </div>
                </div>
                
                {activeTool === 'fruit' && (
                  <div className="mt-4 p-3 bg-white dark:bg-zinc-800 rounded-lg text-xs space-y-3 cursor-default" onClick={e => e.stopPropagation()}>
                    <div>
                      <label className="block text-[10px] text-zinc-500 mb-1">Gestation Week Selection:</label>
                      <input 
                        type="range" 
                        min="10" 
                        max="40" 
                        value={fruitGestationWeek} 
                        onChange={e => setFruitGestationWeek(Number(e.target.value))}
                        className="w-full accent-rose-500" 
                      />
                      <div className="flex justify-between text-[9px] text-zinc-400 mt-0.5">
                        <span>Week 10</span>
                        <span>Week 25</span>
                        <span>Week 40</span>
                      </div>
                    </div>

                    <div className="p-3 border rounded-lg bg-rose-50/50 dark:bg-zinc-900 text-center space-y-2">
                      <p className="font-bold text-rose-500 text-sm">Gestation Week {fruitGestationWeek}</p>
                      
                      {fruitGestationWeek < 15 ? (
                        <div>
                          <p className="text-3xl">🌰</p>
                          <strong className="block text-slate-800 dark:text-zinc-200 mt-1">Size of a Fluted Pumpkin Leaf seed (Ugu)</strong>
                          <p className="text-[11px] text-zinc-500 mt-1">Baby's vocal cords and tiny fingernails are rapidly taking shape this week!</p>
                        </div>
                      ) : fruitGestationWeek < 28 ? (
                        <div>
                          <p className="text-3xl">🥭</p>
                          <strong className="block text-slate-800 dark:text-zinc-200 mt-1">Size of a Local Sweet Mango (approx. 33 cm)</strong>
                          <p className="text-[11px] text-zinc-500 mt-1">Your baby can now hear external sounds and music. They are swallowing amniotic fluids to train digestive mechanisms.</p>
                        </div>
                      ) : (
                        <div>
                          <p className="text-3xl">🍉</p>
                          <strong className="block text-slate-800 dark:text-zinc-200 mt-1">Size of an Indigenous Watermelon</strong>
                          <p className="text-[11px] text-zinc-500 mt-1">Baby has reached full lung expansion and is adjusting positions to brace downwards for birth delivery.</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* AI-4: Birth Plan Builder */}
              <div 
                onClick={() => setActiveTool(activeTool === 'plan' ? null : 'plan')}
                className={`p-4 rounded-xl border cursor-pointer hover:border-rose-500 transition-all ${activeTool === 'plan' ? 'border-rose-500 bg-rose-500/5' : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'}`}
              >
                <div className="flex items-center space-x-2.5">
                  <div className="p-2 bg-emerald-100 text-emerald-700 rounded-lg">
                    <ClipboardList className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-xs text-slate-800 dark:text-zinc-100">AI-4: Interactive Birth Plan Builder</h3>
                    <p className="text-[10px] text-zinc-400">Step-by-step custom planning document generator.</p>
                  </div>
                </div>
                
                {activeTool === 'plan' && (
                  <div className="mt-4 p-3 bg-white dark:bg-zinc-800 rounded-lg text-xs space-y-3 cursor-default" onClick={e => e.stopPropagation()}>
                    <div className="space-y-2">
                      <div>
                        <label className="block text-[10px] text-zinc-500 mb-0.5">Primary Support Person:</label>
                        <input 
                          type="text" 
                          value={birthPlanAnswers.supportPerson} 
                          onChange={e => setBirthPlanAnswers({...birthPlanAnswers, supportPerson: e.target.value})}
                          className="w-full p-1.5 border rounded text-xs" 
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-zinc-500 mb-0.5">Atmosphere Preferences:</label>
                        <input 
                          type="text" 
                          value={birthPlanAnswers.environment} 
                          onChange={e => setBirthPlanAnswers({...birthPlanAnswers, environment: e.target.value})}
                          className="w-full p-1.5 border rounded text-xs" 
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-zinc-500 mb-0.5">Pain Management Strategy:</label>
                        <input 
                          type="text" 
                          value={birthPlanAnswers.painRelief} 
                          onChange={e => setBirthPlanAnswers({...birthPlanAnswers, painRelief: e.target.value})}
                          className="w-full p-1.5 border rounded text-xs" 
                        />
                      </div>
                    </div>

                    <button 
                      onClick={handleBuildBirthPlan}
                      className="w-full py-1.5 rounded bg-rose-500 hover:bg-rose-600 text-white font-bold transition"
                    >
                      Compile Official Birth Plan
                    </button>

                    {birthPlanGenerated && (
                      <div className="p-2.5 bg-slate-50 dark:bg-zinc-900 border text-[10px] font-mono leading-relaxed whitespace-pre-wrap max-h-48 overflow-y-auto">
                        {birthPlanGenerated}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* F9: Interactive Hospital Locator & Travel Duration Router */}
              <div 
                onClick={() => setActiveTool(activeTool === 'hospital_locator' ? null : 'hospital_locator')}
                className={`p-4 rounded-xl border cursor-pointer hover:border-rose-500 transition-all sm:col-span-2 ${activeTool === 'hospital_locator' ? 'border-rose-500 bg-rose-500/5' : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'}`}
              >
                <div className="flex items-center space-x-2.5">
                  <div className="p-2 bg-rose-100 text-rose-700 rounded-lg">
                    <MapPin className="w-5 h-5 text-rose-600" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-bold text-xs text-slate-800 dark:text-zinc-100 flex items-center justify-between">
                      <span>Maternal Hospital Proximity Locator & Active Router</span>
                      <span className="text-[10px] bg-rose-100 text-rose-800 px-1.5 rounded font-bold">New</span>
                    </h3>
                    <p className="text-[10px] text-zinc-400">View nearest obstetric suites, emergency transit, and travel duration times.</p>
                  </div>
                </div>
                
                {activeTool === 'hospital_locator' && (
                  <div className="mt-4 p-4 bg-white dark:bg-zinc-800 rounded-xl text-xs space-y-4 cursor-default" onClick={e => e.stopPropagation()}>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[10px] text-zinc-500 font-bold mb-1">Search Maternal Care Clinics</label>
                        <div className="relative">
                          <input 
                            type="text" 
                            value={hospitalSearchQuery} 
                            onChange={e => setHospitalSearchQuery(e.target.value)}
                            placeholder="E.g., General Hospital, Clinic..."
                            className={`w-full p-2 pl-7 rounded-lg border text-xs focus:ring-1 focus:ring-rose-500 ${theme === 'dark' ? 'bg-zinc-900 border-zinc-700 text-white' : 'bg-slate-50 border-slate-200'}`}
                          />
                          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2 top-2.5" />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[10px] text-zinc-500 font-bold mb-1">Maximum Distance ({hospitalSearchRadius} km)</label>
                        <input 
                          type="range" 
                          min="3" 
                          max="40" 
                          value={hospitalSearchRadius} 
                          onChange={e => setHospitalSearchRadius(Number(e.target.value))}
                          className="w-full accent-rose-500 mt-1" 
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-zinc-500 font-bold mb-1">Preferred Transportation</label>
                        <div className="grid grid-cols-3 gap-1">
                          {(['driving', 'transit', 'walking'] as const).map(mode => (
                            <button
                              key={mode}
                              onClick={() => setHospitalTravelMode(mode)}
                              className={`py-1.5 rounded-lg border text-[10px] font-bold capitalize transition ${hospitalTravelMode === mode ? 'bg-rose-500 text-white border-rose-500' : 'bg-slate-50 dark:bg-zinc-900 border-slate-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'}`}
                            >
                              {mode === 'driving' ? '🚗 Car' : mode === 'transit' ? '🚌 Bus' : '🚶 Walk'}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="p-3 border border-rose-200 bg-rose-500/5 rounded-xl space-y-2">
                      <h4 className="font-bold text-slate-800 dark:text-zinc-200 text-xs flex items-center space-x-1">
                        <Navigation className="w-3.5 h-3.5 text-rose-500" />
                        <span>Maternal Emergency Transit Proximity Radar</span>
                      </h4>
                      <p className="text-[11px] text-zinc-500 leading-relaxed">
                        Displaying local hospitals sorted by closest proximity to your profile location <strong>({user?.city || 'Selected Region'}, {user?.country_code})</strong>:
                      </p>

                      <div className="space-y-3 mt-2 max-h-60 overflow-y-auto">
                        {hospitals
                          .filter(h => !hospitalSearchQuery || h.name.toLowerCase().includes(hospitalSearchQuery.toLowerCase()))
                          .filter(h => (h.distance_km || 5) <= hospitalSearchRadius)
                          .map((hospital, i) => {
                            const est_time = hospitalTravelMode === 'driving' 
                              ? hospital.travel_time_driving_mins 
                              : hospitalTravelMode === 'transit' 
                                ? hospital.travel_time_transit_mins 
                                : hospital.travel_time_walking_mins;

                            const time_display = est_time >= 60 
                              ? `${Math.floor(est_time / 60)}h ${est_time % 60}m` 
                              : `${est_time} mins`;

                            return (
                              <div key={hospital.id || i} className="p-3 bg-white dark:bg-zinc-900 rounded-xl border hover:shadow-md transition space-y-2 relative border-slate-200 dark:border-zinc-800">
                                <div className="flex justify-between items-start">
                                  <div>
                                    <h5 className="font-bold text-slate-800 dark:text-zinc-200 text-xs">{hospital.name}</h5>
                                    <p className="text-[10px] text-zinc-500 mt-0.5">{hospital.address}</p>
                                  </div>
                                  <div className="text-right flex flex-col items-end">
                                    <span className="text-rose-600 font-extrabold text-sm block">{hospital.distance_km || (i === 0 ? 1.2 : i === 1 ? 3.5 : 8.2)} km</span>
                                    <span className="text-[10px] text-zinc-400 flex items-center space-x-0.5 mt-0.5">
                                      <Clock className="w-3 h-3 text-rose-500 shrink-0" />
                                      <strong className="text-rose-500">{time_display} close by</strong>
                                    </span>
                                  </div>
                                </div>

                                <div className="flex flex-wrap gap-1.5 pt-1">
                                  {(hospital.services_offered || ['24/7 Obstetric Unit', 'NICU support']).map((serv: string, idx: number) => (
                                    <span key={idx} className="bg-slate-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 px-2 py-0.5 rounded text-[9px] font-medium border border-slate-200/50 dark:border-zinc-700/50">
                                      {serv}
                                    </span>
                                  ))}
                                </div>

                                <div className="flex items-center justify-between border-t border-slate-100 dark:border-zinc-800/80 pt-2 text-[10px]">
                                  <div className="flex items-center space-x-1.5 text-zinc-500">
                                    <Phone className="w-3 h-3 text-emerald-600" />
                                    <span>{hospital.phone}</span>
                                  </div>
                                  <button
                                    onClick={() => alert(`Simulating navigation routes via Google Maps API. Navigating to ${hospital.name} via ${hospitalTravelMode}. Total distance: ${hospital.distance_km} km. Estimated travel: ${time_display}.`)}
                                    className="bg-rose-500 text-white font-bold px-3 py-1 rounded-lg text-[9px] hover:bg-rose-600 transition"
                                  >
                                    Get Navigation GPS Routes
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* F10: Baby Name Recommender by Country & Tribe */}
              <div 
                onClick={() => setActiveTool(activeTool === 'name_recommender' ? null : 'name_recommender')}
                className={`p-4 rounded-xl border cursor-pointer hover:border-rose-500 transition-all sm:col-span-2 ${activeTool === 'name_recommender' ? 'border-rose-500 bg-rose-500/5' : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'}`}
              >
                <div className="flex items-center space-x-2.5">
                  <div className="p-2 bg-amber-100 text-amber-700 rounded-lg">
                    <Baby className="w-5 h-5 text-amber-600" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-bold text-xs text-slate-800 dark:text-zinc-100 flex items-center justify-between">
                      <span>👶 Indigenous Baby Name Recommender</span>
                      <span className="text-[10px] bg-amber-100 text-amber-800 px-1.5 rounded font-bold">New</span>
                    </h3>
                    <p className="text-[10px] text-zinc-400">Discover beautiful baby names rooted in your selected Country, Tribe, Clan, or cultural story.</p>
                  </div>
                </div>
                
                {activeTool === 'name_recommender' && (
                  <div className="mt-4 p-4 bg-white dark:bg-zinc-800 rounded-xl text-xs space-y-4 cursor-default" onClick={e => e.stopPropagation()}>
                    <form onSubmit={handleGenerateNames} className="grid grid-cols-1 md:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[10px] text-zinc-500 mb-1">Tradition Country</label>
                        <select
                          value={user?.country_code || regSimpleForm.country_code}
                          disabled
                          className={`w-full p-2 rounded-lg border text-xs focus:ring-1 focus:ring-amber-500 ${theme === 'dark' ? 'bg-zinc-900 border-zinc-700 text-white' : 'bg-slate-50 border-slate-200'}`}
                        >
                          {allCountries.map((c) => (
                            <option key={c.code} value={c.code}>{getFlagEmoji(c.code)} {c.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] text-zinc-500 mb-1">Tribe / Clan / Lineage</label>
                        <select
                          value={nameRecForm.tribe}
                          onChange={e => setNameRecForm({ ...nameRecForm, tribe: e.target.value })}
                          className={`w-full p-2 rounded-lg border text-xs focus:ring-1 focus:ring-amber-500 ${theme === 'dark' ? 'bg-zinc-900 border-zinc-700 text-white' : 'bg-slate-50 border-slate-200'}`}
                        >
                          <option value="Yoruba">Yoruba (Nigeria)</option>
                          <option value="Igbo">Igbo (Nigeria)</option>
                          <option value="Hausa">Hausa (Nigeria)</option>
                          <option value="Zulu">Zulu (South Africa)</option>
                          <option value="Cherokee">Cherokee (Indigenous American)</option>
                          <option value="Celtic">Celtic (Western Europe)</option>
                          <option value="Bengali">Bengali (South Asia)</option>
                          <option value="General">General local Tradition</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] text-zinc-500 mb-1">Desired Theme / Meaning</label>
                        <select
                          value={nameRecForm.theme}
                          onChange={e => setNameRecForm({ ...nameRecForm, theme: e.target.value })}
                          className={`w-full p-2 rounded-lg border text-xs focus:ring-1 focus:ring-amber-500 ${theme === 'dark' ? 'bg-zinc-900 border-zinc-700 text-white' : 'bg-slate-50 border-slate-200'}`}
                        >
                          <option value="blessing">Blessing / Gift from Above</option>
                          <option value="joy">Joy / Celebration / Smile</option>
                          <option value="strength">Strength / Warrior / Protector</option>
                          <option value="peace">Peace / Calmness / Harmony</option>
                          <option value="wealth">Wealth / Abundance / Golden</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] text-zinc-500 mb-1">Gender</label>
                        <div className="grid grid-cols-3 gap-1">
                          {['unisex', 'boy', 'girl'].map(g => (
                            <button
                              type="button"
                              key={g}
                              onClick={() => setNameRecForm({ ...nameRecForm, gender: g })}
                              className={`py-1.5 rounded-lg border text-[10px] font-semibold capitalize transition ${nameRecForm.gender === g ? 'bg-amber-500 text-white border-amber-500' : 'bg-slate-50 dark:bg-zinc-900 border-slate-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'}`}
                            >
                              {g}
                            </button>
                          ))}
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={loadingNames}
                        className="w-full md:col-span-4 py-2 bg-gradient-to-r from-amber-500 to-yellow-500 text-white font-bold rounded-xl text-xs hover:from-amber-600 hover:to-yellow-600 transition flex items-center justify-center space-x-1.5 shadow-lg shadow-amber-500/15"
                      >
                        {loadingNames ? (
                          <>
                            <RefreshCw className="w-4.5 h-4.5 animate-spin" />
                            <span>Interrogating cultural databases...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4.5 h-4.5" />
                            <span>Recommend Beautiful Cultural Names 👶</span>
                          </>
                        )}
                      </button>
                    </form>

                    {nameRecommendations.length > 0 && (
                      <div className="space-y-3 mt-4 border-t pt-4">
                        <h4 className="font-bold text-xs text-amber-700 dark:text-amber-400">Discoveries Tailored to your traditions:</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {nameRecommendations.map((n, idx) => (
                            <div key={idx} className="p-3 bg-amber-50/50 dark:bg-zinc-900 rounded-xl border border-amber-200/40 dark:border-zinc-800 space-y-1.5 hover:shadow-sm transition">
                              <div className="flex justify-between items-start">
                                <div>
                                  <strong className="text-sm text-slate-800 dark:text-zinc-100">{n.name}</strong>
                                  <span className="block text-[10px] text-zinc-400 italic">Pronounced: {n.pronunciation}</span>
                                </div>
                                <button 
                                  onClick={() => alert(`Simulating pronunciation of "${n.name}". Sound wave: "${n.pronunciation}" spoken cleanly using BumpSure Vocals.`)}
                                  className="p-1 bg-amber-100 dark:bg-zinc-800 rounded text-amber-700 dark:text-amber-400 hover:bg-amber-200 transition"
                                  title="Listen Pronunciation"
                                >
                                  <Volume2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <p className="text-[11px] leading-tight text-slate-700 dark:text-zinc-300">
                                <strong className="text-amber-700 dark:text-amber-500 font-semibold">Meaning:</strong> {n.meaning}
                              </p>
                              <p className="text-[10px] leading-relaxed text-zinc-500 border-t dark:border-zinc-800 pt-1.5">
                                {n.cultural_story}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

            </div>

          </div>
        )}


        {/* ==================== TAB 5: MORE STORIES & INFO ==================== */}
        {activeTab === 'more' && (
          <div className="space-y-6">
            
            {/* App philosophy copy pasted directly as mandated */}
            <div className={`p-5 rounded-2xl border ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200'}`}>
              <h2 className="text-lg font-bold text-rose-500 mb-2">About, Aim & Why</h2>
              
              <div className="space-y-4 text-xs text-slate-600 dark:text-zinc-300 leading-relaxed">
                <div>
                  <h3 className="font-bold text-slate-800 dark:text-zinc-100 text-sm">About BumpSure</h3>
                  <p>BumpSure is a revolutionary, globally accessible maternal health ecosystem. We fuse artificial intelligence with local cultural intelligence to create a personal, predictive, and protective companion for women. We are not a replacement for a doctor; we are the bridge that ensures you arrive at the doctor's office safer, more informed, and less anxious. Our infrastructure is built on open-source, scalable cloud technology, ensuring that a mother in a rural hamlet receives the same blazing-fast, accurate guidance as a mother in a high-rise penthouse.</p>
                </div>

                <div>
                  <h3 className="font-bold text-slate-800 dark:text-zinc-100 text-sm">Our Aim</h3>
                  <p>To dismantle the geographic and linguistic barriers that lead to preventable maternal and infant deaths. We aim to compress the "Golden Hour" of emergency response by ensuring that alarming health patterns are detected and communicated to a mother's support network within seconds. We aim to nurture mental well-being by normalizing the emotional rollercoaster of pregnancy through anonymous community and AI-led therapeutic check-ins.</p>
                </div>

                <div>
                  <h3 className="font-bold text-slate-800 dark:text-zinc-100 text-sm">Why This App Is Essential</h3>
                  <p>Because data saves lives. Simple graphs of blood pressure or kick counts mean nothing if no one acts on them. BumpSure acts. It transforms raw data into urgent, understandable, and actionable alerts. It recognizes that pregnancy is a community event—so we bring the community (partner, doctor, family) into the loop digitally. In a world where misinformation spreads faster than light, BumpSure is the anchor of vetted, evidence-based truth, personalized to your body and your location.</p>
                </div>
              </div>
            </div>

            {/* BUMPSURE RICH MEDIA EDUCATION (VIDEOS & IMAGES) */}
            <div className={`p-5 rounded-2xl border ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200'}`}>
              <h3 className="font-bold text-sm text-rose-500 mb-1 flex items-center space-x-2">
                <Video className="w-4 h-4 text-rose-600" />
                <span>Interactive Video & Visual Wellness Suite</span>
              </h3>
              <p className="text-xs text-zinc-500 mb-4">Vetted clinical tutorials, physical prenatal preparation exercises, and mindfulness imagery.</p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* VIDEO 1: PRENATAL YOGA */}
                <div className="p-3 bg-slate-50 dark:bg-zinc-950 rounded-xl border border-slate-100 dark:border-zinc-800 space-y-2">
                  <div className="relative aspect-video rounded-lg overflow-hidden bg-zinc-900">
                    <video
                      id="prenatal-exercise-video"
                      className="w-full h-full object-cover"
                      playsInline
                      muted
                      loop
                      src="https://assets.mixkit.co/videos/preview/mixkit-pregnant-woman-doing-yoga-41723-large.mp4"
                      ref={(el) => {
                        if (el) {
                          if (exerciseVideoPlaying) {
                            el.play().catch(() => {});
                          } else {
                            el.pause();
                          }
                        }
                      }}
                    />
                    <div className="absolute inset-0 bg-black/30 flex flex-col justify-between p-3 text-white">
                      <span className="text-[10px] bg-rose-500 text-white font-bold px-2 py-0.5 rounded-full w-max">Tutorial 1 • Trimester 2</span>
                      <div className="flex items-center justify-between">
                        <button
                          onClick={() => setExerciseVideoPlaying(!exerciseVideoPlaying)}
                          className="p-2 bg-rose-500 hover:bg-rose-600 rounded-full text-white transition transform hover:scale-110"
                        >
                          {exerciseVideoPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-white" />}
                        </button>
                        <span className="text-[10px] font-mono">01:42 / 03:00</span>
                      </div>
                    </div>
                  </div>
                  <h4 className="font-bold text-slate-800 dark:text-zinc-200 text-xs">Safe Pelvic & Diaphragmatic Stretches</h4>
                  <p className="text-[11px] text-zinc-500 leading-tight">Gently opens pelvic joints to ease delivery and regulate breathing under contraction stressors.</p>
                </div>

                {/* VIDEO 2: MINDFULNESS BELLY LOOPS */}
                <div className="p-3 bg-slate-50 dark:bg-zinc-950 rounded-xl border border-slate-100 dark:border-zinc-800 space-y-2">
                  <div className="relative aspect-video rounded-lg overflow-hidden bg-zinc-900">
                    <video
                      id="maternal-breathing-video"
                      className="w-full h-full object-cover"
                      playsInline
                      muted
                      loop
                      src="https://assets.mixkit.co/videos/preview/mixkit-holding-a-pregnant-belly-41724-large.mp4"
                      ref={(el) => {
                        if (el) {
                          if (aboutVideoPlaying) {
                            el.play().catch(() => {});
                          } else {
                            el.pause();
                          }
                        }
                      }}
                    />
                    <div className="absolute inset-0 bg-black/30 flex flex-col justify-between p-3 text-white">
                      <span className="text-[10px] bg-amber-500 text-slate-950 font-bold px-2 py-0.5 rounded-full w-max">Tutorial 2 • Mental Peace</span>
                      <div className="flex items-center justify-between">
                        <button
                          onClick={() => setAboutVideoPlaying(!aboutVideoPlaying)}
                          className="p-2 bg-amber-500 hover:bg-amber-600 rounded-full text-slate-950 transition transform hover:scale-110"
                        >
                          {aboutVideoPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-slate-950" />}
                        </button>
                        <span className="text-[10px] font-mono">00:58 / 02:30</span>
                      </div>
                    </div>
                  </div>
                  <h4 className="font-bold text-slate-800 dark:text-zinc-200 text-xs">Placental Bond & Guided Belly Touch</h4>
                  <p className="text-[11px] text-zinc-500 leading-tight">Establishes connection through rhythmic stroking. Shown to lower cortisol levels significantly.</p>
                </div>
              </div>

              {/* STUNNING INFOGRAPHICS IMAGE GALLERY */}
              <div className="mt-4 pt-4 border-t border-slate-100 dark:border-zinc-800/60">
                <h4 className="font-bold text-slate-800 dark:text-zinc-200 text-xs mb-2">Visual Core Nutrition & Hydration Milestones</h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="p-2 rounded-xl bg-slate-100/60 dark:bg-zinc-900/60 text-center space-y-1.5 border border-slate-200/40">
                    <img 
                      src="https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&q=80&w=300" 
                      alt="Organic fruits nutrition" 
                      className="w-full h-24 object-cover rounded-lg"
                      referrerPolicy="no-referrer"
                    />
                    <div>
                      <strong className="block text-[11px] text-slate-800 dark:text-zinc-200">1. Vital Folate Intake</strong>
                      <span className="text-[10px] text-zinc-400">Guards fetal spine tube</span>
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-100/60 dark:bg-zinc-900/60 text-center space-y-1.5 border border-slate-200/40">
                    <img 
                      src="https://images.unsplash.com/photo-1548839140-29a749e1cf4d?auto=format&fit=crop&q=80&w=300" 
                      alt="Pure water glass hydration" 
                      className="w-full h-24 object-cover rounded-lg"
                      referrerPolicy="no-referrer"
                    />
                    <div>
                      <strong className="block text-[11px] text-slate-800 dark:text-zinc-200">2. Amniotic Fluids</strong>
                      <span className="text-[10px] text-zinc-400">Pristine 3L daily target</span>
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-100/60 dark:bg-zinc-900/60 text-center space-y-1.5 border border-slate-200/40 col-span-2 sm:col-span-1">
                    <img 
                      src="https://images.unsplash.com/photo-1516627145497-ae6968895b74?auto=format&fit=crop&q=80&w=300" 
                      alt="Mother holding infant" 
                      className="w-full h-24 object-cover rounded-lg"
                      referrerPolicy="no-referrer"
                    />
                    <div>
                      <strong className="block text-[11px] text-slate-800 dark:text-zinc-200">3. Skin-to-Skin Bonding</strong>
                      <span className="text-[10px] text-zinc-400">Drives secure attachment</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* COMMUNITY STORIES FORUM SHARE (F5 - Story Interactions) */}
            <div className={`p-5 rounded-2xl border ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200 shadow-sm'}`}>
              <h3 className="font-bold text-sm text-slate-800 dark:text-zinc-100 mb-1 flex items-center space-x-1">
                <Users className="w-4 h-4 text-rose-500" />
                <span>Maternal Stories Peer Circle</span>
              </h3>
              <p className="text-[11px] text-zinc-500 mb-3">Read anonymous support stories or share your experience securely with mothers across the globe.</p>

              <form onSubmit={handlePostStory} className="space-y-3">
                <textarea 
                  value={newStoryText} 
                  onChange={e => setNewStoryText(e.target.value)}
                  placeholder="Share details of your gestational week milestone, ultrasound experiences, or mental health check-ins..."
                  className={`w-full p-2.5 text-xs rounded-xl border focus:outline-none focus:ring-1 focus:ring-rose-500 h-20 ${theme === 'dark' ? 'bg-zinc-800 border-zinc-700 text-white' : 'bg-slate-50 border-slate-200'}`}
                  required 
                />
                
                <div className="flex justify-between items-center text-xs">
                  <label className="flex items-center space-x-1 cursor-pointer">
                    <input 
                      type="checkbox" 
                      checked={storyAnonymous} 
                      onChange={e => setStoryAnonymous(e.target.checked)}
                      className="rounded text-rose-500 focus:ring-rose-500" 
                    />
                    <span>Post anonymously</span>
                  </label>
                  
                  <button 
                    type="submit" 
                    className="px-4 py-1.5 bg-rose-500 hover:bg-rose-600 text-white font-bold rounded-lg transition"
                  >
                    Share with Peer Circle
                  </button>
                </div>
              </form>

              {/* Feed lists */}
              <div className="mt-5 space-y-4 pt-4 border-t border-slate-100 dark:border-zinc-800">
                {stories.map((story: any) => (
                  <div key={story.id} className="p-3 bg-slate-50 dark:bg-zinc-900 rounded-xl space-y-2 border">
                    <div className="flex justify-between items-center text-[10px] font-bold text-zinc-400">
                      <span>{story.display_name}</span>
                      <span>{new Date(story.created_at).toLocaleDateString()}</span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-zinc-300 leading-relaxed">{story.content}</p>
                    <div className="flex justify-end">
                      <button 
                        onClick={() => handleLikeStory(story.id)}
                        className="flex items-center space-x-1 text-[11px] text-rose-500 font-semibold bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 rounded-full hover:bg-rose-100"
                      >
                        <span>❤️ {story.likes}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* SIMULATED HUSBAND/PARTNER WELCOME OUTBOX */}
            <div className={`p-5 rounded-2xl border ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200 shadow-sm'}`}>
              <div className="flex items-center space-x-2 mb-2">
                <div className="p-1.5 bg-rose-500/10 rounded-lg">
                  <Mail className="w-4 h-4 text-rose-500" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-800 dark:text-zinc-100">
                    📬 Simulated Husband & Partner Outbox
                  </h3>
                  <p className="text-[10px] text-zinc-400">
                    Vetted Welcome & Clinical Importance Notifications
                  </p>
                </div>
              </div>

              <p className="text-xs text-slate-600 dark:text-zinc-300 leading-relaxed mb-4">
                To keep both mom and her support loop active, BumpSure dispatches an automated, humanized welcome email to her husband immediately upon maternal sign-up. This outlines the <strong>critical clinical importance</strong> of their joint tracking and provides their secure login OTP.
              </p>

              {simulatedEmails.length === 0 ? (
                <div className="text-center p-6 border border-dashed rounded-xl border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-950/30">
                  <Mail className="w-8 h-8 text-zinc-300 dark:text-zinc-700 mx-auto mb-2" />
                  <p className="text-xs font-medium text-zinc-500">No partner welcome emails simulated yet</p>
                  <p className="text-[10px] text-zinc-400 mt-1 max-w-xs mx-auto">
                    Try registering a new maternal account with Husband/Partner details at the top of this page or via Onboarding!
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {simulatedEmails.map((email: any) => {
                    const isExpanded = selectedEmailId === email.id;
                    return (
                      <div 
                        key={email.id} 
                        className={`p-3 rounded-xl border transition ${
                          isExpanded 
                            ? 'bg-rose-50/30 dark:bg-rose-950/10 border-rose-500/30' 
                            : 'bg-slate-50 dark:bg-zinc-900/50 border-slate-100 dark:border-zinc-800/80 hover:bg-slate-100/50'
                        }`}
                      >
                        <div className="flex justify-between items-start">
                          <div className="space-y-0.5 animate-fade-in">
                            <span className="text-[9px] font-bold text-rose-500 uppercase tracking-wider">Simulated Welcome Email</span>
                            <h4 className="font-bold text-xs text-slate-800 dark:text-zinc-200">
                              {email.subject}
                            </h4>
                            <p className="text-[11px] text-zinc-500">
                              To: <strong className="text-slate-700 dark:text-zinc-300">{email.to_name}</strong> &lt;{email.to_email}&gt;
                            </p>
                          </div>
                          <span className="text-[9px] text-zinc-400 shrink-0 font-mono">
                            {new Date(email.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>

                        <div className="mt-2.5 flex justify-between items-center border-t dark:border-zinc-800/60 pt-2 text-[11px]">
                          <span className="text-zinc-400 flex items-center space-x-1">
                            <span>🔑 Sync OTP:</span>
                            <strong className="text-emerald-600 dark:text-emerald-400 font-mono bg-emerald-100/60 dark:bg-emerald-950/40 px-1.5 py-0.5 rounded text-[10px]">
                              {email.partner_code}
                            </strong>
                          </span>
                          <button
                            onClick={() => setSelectedEmailId(isExpanded ? null : email.id)}
                            className="text-rose-500 font-bold hover:text-rose-600 flex items-center space-x-1"
                          >
                            <span>{isExpanded ? 'Collapse Message' : 'View Full Email Message'}</span>
                          </button>
                        </div>

                        {isExpanded && (
                          <div className="mt-3 p-3 rounded-lg bg-white dark:bg-zinc-950 border text-xs text-slate-700 dark:text-zinc-300 font-sans whitespace-pre-line leading-relaxed shadow-inner overflow-x-auto max-h-96">
                            <div className="border-b dark:border-zinc-800 pb-2 mb-2 font-mono text-[10px] text-zinc-400 space-y-0.5">
                              <div><strong>From:</strong> {email.from_name} &lt;no-reply@bumpsure.ai&gt;</div>
                              <div><strong>To:</strong> {email.to_name} &lt;{email.to_email}&gt;</div>
                              <div><strong>Subject:</strong> {email.subject}</div>
                            </div>
                            {email.body}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* SUPABASE CONNECTION SETTINGS HUB */}
            <SupabaseConnection theme={theme} />

            {/* CLINICAL DISCLAIMER */}
            <div className="p-4 rounded-xl bg-slate-100 dark:bg-zinc-800 text-[10px] text-zinc-500 leading-relaxed text-center border">
              ❤️ BumpSure AI | Always consult your local healthcare provider for urgent medical decisions. 
              <br />All predictive analytics and automated communication systems are simulated for proof-of-concept testing in the AI Studio Sandbox.
            </div>

          </div>
        )}

      </main>

      {/* FIXED BOTTOM NAVIGATION BAR */}
      <nav className={`fixed bottom-0 left-0 right-0 z-40 border-t px-2 py-2 flex justify-around items-center backdrop-blur-md shadow-lg ${theme === 'dark' ? 'bg-zinc-900/95 border-zinc-800 text-zinc-400' : 'bg-white/95 border-slate-200 text-slate-500'}`}>
        <button 
          id="nav-home"
          onClick={() => { setActiveTab('home'); setActiveTool(null); }}
          className={`flex flex-col items-center space-y-1 p-1 flex-1 transition ${activeTab === 'home' ? 'text-rose-500 font-bold' : 'hover:text-rose-400'}`}
        >
          <Compass className="w-5 h-5" />
          <span className="text-[10px]">Home</span>
        </button>

        <button 
          id="nav-timeline"
          onClick={() => { setActiveTab('timeline'); setActiveTool(null); }}
          className={`flex flex-col items-center space-y-1 p-1 flex-1 transition ${activeTab === 'timeline' ? 'text-rose-500 font-bold' : 'hover:text-rose-400'}`}
        >
          <Activity className="w-5 h-5" />
          <span className="text-[10px]">Timeline</span>
        </button>

        <button 
          id="nav-chat"
          onClick={() => { setActiveTab('chat'); setActiveTool(null); }}
          className={`flex flex-col items-center space-y-1 p-1 flex-1 transition ${activeTab === 'chat' ? 'text-rose-500 font-bold' : 'hover:text-rose-400'}`}
        >
          <Sparkles className="w-5 h-5" />
          <span className="text-[10px]">BumpChat</span>
        </button>

        <button 
          id="nav-tools"
          onClick={() => { setActiveTab('tools'); }}
          className={`flex flex-col items-center space-y-1 p-1 flex-1 transition ${activeTab === 'tools' ? 'text-rose-500 font-bold' : 'hover:text-rose-400'}`}
        >
          <ListTodo className="w-5 h-5" />
          <span className="text-[10px]">Safety Tools</span>
        </button>

        <button 
          id="nav-more"
          onClick={() => { setActiveTab('more'); setActiveTool(null); }}
          className={`flex flex-col items-center space-y-1 p-1 flex-1 transition ${activeTab === 'more' ? 'text-rose-500 font-bold' : 'hover:text-rose-400'}`}
        >
          <Users className="w-5 h-5" />
          <span className="text-[10px]">Peer Circle</span>
        </button>
      </nav>

    </div>
  );
}
