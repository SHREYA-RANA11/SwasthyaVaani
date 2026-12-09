import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
// import VoiceAssistant from '../components/VoiceAssistant';
import FloatingHealthAssistant from '../components/FloatingHealthAssistant';
import API, { errorMessage } from '../api';
import { useAuth } from '../useAuth';
import { useCachedGet } from '../useCachedGet';
import { useReminders } from '../useReminders';
import { hasVoice, speak, speechSupported } from '../speech';
import { localDate, localTime, prettyTime } from '../time';


import Layout from '../components/Layout';
import StatCard from '../components/StatCard';
import OfflineBanner from '../components/OfflineBanner';
import UploadPrescription from '../components/UploadPrescription';
import MedicalHistory from '../components/MedicalHistory';
import MedicalDocuments from '../components/MedicalDocuments';
import HealthLibrary from '../components/HealthLibrary';

// Patient dashboard navigation.
const NAV = [
  { id: 'today', label: "Today's medicines" },
  { id: 'upload', label: 'Upload prescription' },
  { id: 'prescriptions', label: 'My prescriptions' },
  { id: 'documents', label: 'My medical documents' },
  { id: 'settings', label: 'Language & reminders' },
  { id: 'emergency', label: 'Emergency help' },
  { id: 'library', label: 'Healthcare Library' },
  { id: 'assistant', label: '💬 Ask Health Assistant' },
  

];

const VALID_SCREENS = NAV.map((item) => item.id);

// Multilingual health tips.
const TIPS = {
  English:
    'Take your medicines on time and drink plenty of clean water.',
  Hindi:
    'दवा समय पर लें और खूब साफ़ पानी पिएं।',
  Gujarati:
    'દવા સમયસર લો અને પુષ્કળ સ્વચ્છ પાણી પીઓ.',
};

// Medicine dose status labels.
const STATUS = {
  taken: 'Taken',
  due: 'Take now',
  missed: 'Missed',
  upcoming: 'Upcoming',
};

// Emergency contact numbers
const EMERGENCY = [
  { name: 'National emergency', number: '112' },
  { name: 'Ambulance', number: '108' },
  { name: 'Mother & child ambulance', number: '102' },
  { name: 'Child helpline', number: '1098' },
  { name: 'Women helpline', number: '181' },
  { name: 'Cyber crime helpline', number: '1930' },
  { name: 'Senior citizens helpline', number: '14567' },
  { name: 'Mental health support (Tele-MANAS)', number: '14416' },
];
export default function PatientDashboard() {
  const { user, setUser } = useAuth();

  // React Router location updates when the URL changes.
  const location = useLocation();

  // Determine the selected dashboard section from the URL hash.
  // There is only ONE requestedScreen and ONE activeScreen.
  const requestedScreen = location.hash.slice(1);

  const activeScreen = VALID_SCREENS.includes(requestedScreen)
    ? requestedScreen
    : 'today';

  const lang = user?.preferred_language || 'English';

  // Medicine schedule clock.
  const [clock, setClock] = useState(() => ({
    date: localDate(),
    now: localTime(),
  }));

  // Voice reminder preference.
  const [speakAloud, setSpeakAloud] = useState(
    () => localStorage.getItem('sv:speakAloud') === '1'
  );

  // Browser notification permission.
  const [notifPerm, setNotifPerm] = useState(
    () =>
      'Notification' in window
        ? Notification.permission
        : 'unsupported'
  );

  // Dashboard messages.
  const [msg, setMsg] = useState({
    type: '',
    text: '',
  });

  // Refresh the medicine schedule every minute.
  useEffect(() => {
    const timer = setInterval(() => {
      setClock({
        date: localDate(),
        now: localTime(),
      });
    }, 60000);

    return () => clearInterval(timer);
  }, []);

  // Fetch today's medicine doses.
  const doses = useCachedGet('/doses', {
    params: clock,
    cacheKey: 'doses',
  });

  // Fetch patient prescriptions.
  const rxList = useCachedGet('/prescriptions');

  // Medicine reminders.
  useReminders({
    doses: doses.data?.doses,
    speakAloud,
    language: lang,
  });

  const d = doses.data;

  const due = d?.doses.filter(
    (dose) => dose.status === 'due'
  ) || [];

  const missed = d?.doses.filter(
    (dose) => dose.status === 'missed'
  ) || [];

  // Mark a medicine dose as taken or undo the action.
  async function mark(dose, taken) {
    try {
      await API.post('/doses/mark', {
        medication_id: dose.medication_id,
        date: dose.scheduled_date,
        time: dose.scheduled_time,
        taken,
      });

      doses.reload();

      setMsg({
        type: 'ok',
        text: taken
          ? 'Medicine marked as taken.'
          : 'Medicine status updated.',
      });
    } catch (err) {
      setMsg({
        type: 'err',
        text: errorMessage(err),
      });
    }
  }

  // Update the patient's preferred language.
  async function changeLanguage(e) {
    try {
      const res = await API.patch('/users/me', {
        preferred_language: e.target.value,
      });

      setUser(res.data);

      setMsg({
        type: 'ok',
        text: 'Language updated successfully.',
      });
    } catch (err) {
      setMsg({
        type: 'err',
        text: errorMessage(err),
      });
    }
  }

  // Request browser notification permission.
  async function enableNotifications() {
    if (!('Notification' in window)) {
      setNotifPerm('unsupported');
      return;
    }

    const permission = await Notification.requestPermission();
    setNotifPerm(permission);
  }

  // Enable or disable spoken reminders.
  function toggleSpeak(e) {
    const enabled = e.target.checked;

    if (
      enabled &&
      (!speechSupported() || !hasVoice(lang))
    ) {
      setMsg({
        type: 'err',
        text: `This phone has no ${lang} voice installed, so reminders cannot be spoken.`,
      });

      return;
    }

    localStorage.setItem(
      'sv:speakAloud',
      enabled ? '1' : '0'
    );

    setSpeakAloud(enabled);
  }

  // Read medicine information aloud.
  function listenTo(dose) {
    const result = speak(
      `${dose.medication_name}. ${dose.instructions || ''}`,
      lang
    );

    if (!result) {
      setMsg({
        type: 'err',
        text: `This phone cannot read ${lang} aloud.`,
      });
    }
  }

  return (
    <Layout
      nav={NAV}
      title="Your Health Dashboard"
      variant="patient"
    >
      {/* Offline information */}
      <OfflineBanner
        offline={doses.offline || rxList.offline}
        savedAt={doses.savedAt || rxList.savedAt}
      />

      {/* Success and error messages */}
      {msg.text && (
        <div className={`alert alert-${msg.type}`}>
          {msg.text}
        </div>
      )}

      {/* =========================================
          HOME: TODAY'S MEDICINES
      ========================================== */}
      {activeScreen === 'today' && (
        <>
          {/* Medicines that are due */}
          {due.length > 0 && (
            <div className="alert alert-due">
              <strong>
                💊 Time to take your medicine
              </strong>

              {due.map((dose) => (
                <div
                  className="row-between"
                  key={`${dose.medication_id}-${dose.scheduled_time}`}
                >
                  <span>
                    {dose.medication_name}
                    {dose.dose && ` (${dose.dose})`}
                  </span>

                  <button
                    className="btn btn-primary"
                    onClick={() => mark(dose, true)}
                  >
                    I took it
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Missed medicine warning */}
          {missed.length > 0 && (
            <div className="alert alert-err">
              ⚠️ You missed {missed.length} dose
              {missed.length > 1 ? 's' : ''} today.
              If you are unsure what to do, ask your
              doctor or health worker.
            </div>
          )}

          {/* Dashboard statistics */}
          <div className="grid stats">
            <StatCard
              label="Taken today"
              value={d ? `${d.taken}/${d.total}` : '…'}
            />

            <StatCard
              label="Missed"
              value={d ? d.missed : '…'}
            />

            <StatCard
              label="Prescriptions"
              value={
                rxList.data
                  ? rxList.data.length
                  : '…'
              }
            />

            <StatCard
              label="My language"
              value={lang}
            />
          </div>

          {/* Health tip */}
          <div className="card tip">
            💡 {TIPS[lang] || TIPS.English}
          </div>

          {/* Today's medicine list */}
          <section id="today" className="card">
            <h2>Today's medicines</h2>

            {doses.error && (
              <div className="alert alert-err">
                {doses.error}
              </div>
            )}

            {d &&
              d.doses.length === 0 &&
              d.as_needed.length === 0 && (
                <p className="muted">
                  No medicines scheduled today.
                  Upload a prescription to get your schedule.
                </p>
              )}

            <ul className="list">
              {d?.doses.map((dose) => (
                <li
                  key={`${dose.medication_id}-${dose.scheduled_time}`}
                  className={
                    dose.status === 'taken' ? 'done' : ''
                  }
                >
                  <div>
                    <strong>
                      {prettyTime(dose.scheduled_time)}
                    </strong>

                    {' · '}

                    {dose.medication_name}

                    {dose.dose && (
                      <span className="muted">
                        {' · '}{dose.dose}
                      </span>
                    )}

                    <div className="muted">
                      {dose.instructions}
                    </div>

                    <span
                      className={`status st-${dose.status}`}
                    >
                      {STATUS[dose.status]}
                    </span>
                  </div>

                  <div className="btn-row">
                    <button
                      className="btn btn-ghost"
                      title="Listen"
                      onClick={() => listenTo(dose)}
                    >
                      🔊
                    </button>

                    {dose.status === 'taken' ? (
                      <button
                        className="btn btn-ghost"
                        onClick={() => mark(dose, false)}
                      >
                        Undo
                      </button>
                    ) : (
                      <button
                        className="btn btn-primary"
                        onClick={() => mark(dose, true)}
                      >
                        Mark taken
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>

            {/* As-needed medicines */}
            {d?.as_needed.length > 0 && (
              <>
                <h3>Only when needed</h3>

                <ul className="list">
                  {d.as_needed.map((dose) => (
                    <li key={dose.medication_id}>
                      <div>
                        <strong>
                          {dose.medication_name}
                        </strong>

                        {dose.dose && (
                          <span className="muted">
                            {' · '}{dose.dose}
                          </span>
                        )}

                        <div className="muted">
                          {dose.instructions}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </>
      )}

      {/* =========================================
          ADD: UPLOAD PRESCRIPTION
      ========================================== */}
      {activeScreen === 'upload' && (
        <section id="upload" className="card">
          <h2>Upload a prescription</h2>

          <UploadPrescription
            defaultLanguage={lang}
          />
        </section>
      )}

      {/* =========================================
          RECORDS: MY PRESCRIPTIONS
      ========================================== */}
      {activeScreen === 'prescriptions' && (
        <section id="prescriptions" className="card">
          <h2>My prescriptions</h2>

          {rxList.data?.length === 0 && (
            <p className="muted">
              Nothing here yet.
            </p>
          )}

          <ul className="list">
            {rxList.data?.map((prescription) => (
              <li key={prescription.id}>
                <div>
                  <strong>
                    {prescription.title}
                  </strong>

                  <div className="muted">
                    {new Date(
                      prescription.created_at
                    ).toLocaleDateString()}

                    {' · '}

                    {prescription.language}

                    {prescription.status === 'processed' &&
                      ` · ${prescription.medicine_count} medicine${prescription.medicine_count === 1 ? '' : 's'}`}
                  </div>

                  {prescription.status === 'failed' && (
                    <span className="status st-missed">
                      Could not read
                    </span>
                  )}

                  {prescription.status === 'processed' &&
                    prescription.reviewed_at && (
                      <span className="status st-taken">
                        Checked ✓
                      </span>
                    )}

                  {prescription.status === 'processed' &&
                    prescription.needs_review && (
                      <span className="status st-due">
                        Needs checking
                      </span>
                    )}
                </div>

                <Link
                  className="btn btn-ghost"
                  to={`/prescriptions/${prescription.id}`}
                >
                  Open
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* =========================================
          DOCUMENTS: REPORTS AND MEDICAL HISTORY
      ========================================== */}
      {activeScreen === 'documents' && (
        <>
          <section id="documents" className="card">
            <h2>My medical documents</h2>

            <p className="muted">
              Upload and manage your discharge summaries
              and medical reports.
            </p>

            <MedicalDocuments />
          </section>

          <section id="history" className="card">
            <h2>Patient Medical History</h2>

            <MedicalHistory />
          </section>
        </>
      )}

      {/* =========================================
          SETTINGS: LANGUAGE AND REMINDERS
      ========================================== */}
      {activeScreen === 'settings' && (
        <section id="settings" className="card">
          <h2>Language &amp; reminders</h2>

          <label className="inline">
            My language

            <select
              value={lang}
              onChange={changeLanguage}
            >
              <option value="English">English</option>
              <option value="Hindi">Hindi</option>
              <option value="Gujarati">Gujarati</option>
            </select>
          </label>

          <div className="settings-row">
            {notifPerm === 'granted' && (
              <span className="status st-taken">
                Notifications on ✓
              </span>
            )}

            {notifPerm === 'default' && (
              <button
                className="btn btn-ghost"
                onClick={enableNotifications}
              >
                🔔 Turn on notifications
              </button>
            )}

            {notifPerm === 'denied' && (
              <span className="muted">
                Notifications are blocked in browser settings.
              </span>
            )}

            {notifPerm === 'unsupported' && (
              <span className="muted">
                Notifications are not supported by this browser.
              </span>
            )}

            <label className="check">
              <input
                type="checkbox"
                checked={speakAloud}
                onChange={toggleSpeak}
              />

              Read reminders aloud
            </label>
          </div>

          <p className="muted">
            Reminders work while this app is open on your phone.
            Keep it open, or add it to your home screen.
          </p>
        </section>
      )}
{activeScreen === 'emergency' && (
  <section id="emergency" className="card emergency-section">
    <div className="emergency-heading">
      <div>
        <h2>Emergency Assistance</h2>
        <p className="muted">
          Important emergency helpline numbers across India.
        </p>
      </div>
      <span className="emergency-badge">Emergency Help</span>
    </div>

    {/* National emergency */}
    <a href="tel:112" className="sos-featured">
      <div>
        <span>National Emergency</span>
        <p>For immediate emergency assistance</p>
      </div>
      <strong>112</strong>
    </a>

    {/* Medical assistance */}
    <h3 className="emergency-subtitle">Medical Assistance</h3>

    <div className="emergency-medical">
      {EMERGENCY.filter((item) =>
        ['108', '102', '14416'].includes(item.number)
      ).map((item) => (
        <a
          key={item.number}
          href={`tel:${item.number}`}
          className="sos-card"
        >
          <span>{item.name}</span>
          <strong>{item.number}</strong>
        </a>
      ))}
    </div>

    {/* Other helplines */}
    <h3 className="emergency-subtitle">
      Other Important Helplines
    </h3>

    <div className="emergency-other">
      {EMERGENCY.filter((item) =>
        ['1098', '181', '1930', '14567'].includes(item.number)
      ).map((item) => (
        <a
          key={item.number}
          href={`tel:${item.number}`}
          className="sos-row"
        >
          <span>{item.name}</span>
          <strong>{item.number}</strong>
        </a>
      ))}
    </div>

    <p className="emergency-note">
      For urgent medical assistance, contact the appropriate
      emergency service. Tap a number to call.
    </p>
  </section>
)}


      {/* =========================================
          HEALTH TIPS: HEALTHCARE LIBRARY
      ========================================== */}
      {activeScreen === 'library' && (
        <section id="library" className="card">
          <h2>Healthcare Library</h2>

          <p className="muted">
            Explore general health information in
            English, Hindi and Gujarati.
          </p>

          <HealthLibrary />
        </section>
      )}
{/* HEALTH ASSISTANT PAGE */}
{activeScreen === 'assistant' && (
  <section id="assistant" className="assistant-page">
    <FloatingHealthAssistant preferredLanguage={lang} />
  </section>
)}

    </Layout>
  );
}
