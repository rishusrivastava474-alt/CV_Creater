import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import {
  Activity, Plus, Search, FileText, Download, Trash2, Edit3,
  Eye, Users, Stethoscope, CheckCircle2, AlertCircle, X, Save
} from 'lucide-react';

const emptyForm = {
  name: '', address: '', contact_number: '', email_id: '',
  qualification: [], qualification_details: {},
  specialization: '', degree: '', photo: '', skills: [],
  professional_summary: '', core_competencies: '',
  experience: '', experience_entries: [{ hospital: '', role: '', specialization: '', from: '', to: '', responsibilities: '' }], research_publications: '', presentations: '', workshops: '',
  outreach: '', personal_details: '', references: '',
  languages_known: '', registration_number: ''
};

const templates = [
  'Modern Medical',
  'Classic Professional',
  'Minimal',
  'Elegant Blue',
  'Executive Navy',
  'Clinical Teal',
  'Academic CV',
  'Corporate Grey'
];
const qualifications = ['MBBS', 'PG', 'SuperSpeciality'];
const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

function parseDetails(value) {
  // API returns qualification_details as an object, while the form stores JSON text.
  // Accept both formats so saved college names remain visible in edit and preview.
  if (!value) return {};
  if (typeof value === 'object' && !Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  return {};
}
function detailsToText(details) {
  return JSON.stringify(details);
}
function normalizeQualifications(value) {
  if (Array.isArray(value)) return value;
  const parts = String(value || '').split(',').map(x => x.trim()).filter(Boolean);
  // Repair legacy values saved as M, B, B, S instead of MBBS.
  if (parts.length > 1 && parts.every(x => x.length === 1)) {
    const joined = parts.join('').toUpperCase();
    if (['MBBS', 'MDMS', 'DM', 'MCH'].includes(joined)) return [joined];
  }
  return parts;
}
function qualificationLabel(value) {
  return normalizeQualifications(value).join(', ');
}

export default function App() {
  const [candidates, setCandidates] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [activeTab, setActiveTab] = useState('create');
  const [search, setSearch] = useState('');
  const [template, setTemplate] = useState(templates[0]);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState({ type: '', text: '' });
  const [optionalDetailsOpen, setOptionalDetailsOpen] = useState(false);

  const notify = (type, text) => {
    setNotice({ type, text });
    window.setTimeout(() => setNotice({ type: '', text: '' }), 3500);
  };

  async function loadCandidates() {
    try {
      const res = await axios.get(`${API_BASE}/candidates`);
      setCandidates(Array.isArray(res.data) ? res.data : (res.data.items || []));
    } catch (err) {
      notify('error', 'Backend se connection nahi ho pa raha. Backend port 8000 par run karein.');
    }
  }

  useEffect(() => { loadCandidates(); }, []);

  const filtered = useMemo(() => candidates.filter(c => {
    const q = search.toLowerCase();
    return [c.name, c.email_id, c.contact_number, c.registration_number]
      .some(v => String(v || '').toLowerCase().includes(q));
  }), [candidates, search]);

  const education = parseDetails(form.qualification_details);

  function updateEducation(qualification, field, value) {
    const next = { ...education, [qualification]: { ...(education[qualification] || {}), [field]: value } };
    setForm(f => ({ ...f, qualification_details: next }));
  }

  function updateExperience(index, field, value) {
    setForm(current => ({ ...current, experience_entries: (current.experience_entries || []).map((entry, i) => i === index ? { ...entry, [field]: value } : entry) }));
  }
  function addExperience() {
    setForm(current => ({ ...current, experience_entries: [...(current.experience_entries || []), { hospital: '', role: '', specialization: '', from: '', to: '', responsibilities: '' }] }));
  }
  function removeExperience(index) {
    setForm(current => ({ ...current, experience_entries: (current.experience_entries || []).filter((_, i) => i !== index) }));
  }

  function updateSkill(index, field, value) {
    setForm(current => ({ ...current, skills: (current.skills || []).map((skill, i) => i === index ? { ...skill, [field]: value } : skill) }));
  }
  function addSkill() {
    setForm(current => ({ ...current, skills: [...(current.skills || []), { name: '', proficiency: 'Not handled' }] }));
  }
  function removeSkill(index) {
    setForm(current => ({ ...current, skills: (current.skills || []).filter((_, i) => i !== index) }));
  }
  function handlePhotoUpload(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) { notify('error', 'Please upload an image file.'); return; }
    if (file.size > 8 * 1024 * 1024) { notify('error', 'Photo must be smaller than 8 MB.'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, 650 / Math.max(image.width, image.height));
        canvas.width = Math.round(image.width * scale); canvas.height = Math.round(image.height * scale);
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
        setForm(current => ({ ...current, photo: canvas.toDataURL('image/jpeg', 0.82) }));
      };
      image.onerror = () => notify('error', 'Photo could not be processed.');
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function toggleQualification(q) {
    const current = Array.isArray(form.qualification) ? form.qualification : [];
    const next = current.includes(q) ? current.filter(x => x !== q) : [...current, q];
    setForm(f => ({ ...f, qualification: next }));
  }

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
  }

  function editCandidate(candidate) {
    const parsed = parseDetails(candidate.qualification_details);
    setForm({
      name: candidate.name || '',
      address: candidate.address || '',
      contact_number: candidate.contact_number || '',
      email_id: candidate.email_id || '',
      qualification: normalizeQualifications(candidate.qualification),
      qualification_details: parsed,
      specialization: parsed._cv?.specialization || '',
      degree: parsed._cv?.degree || '',
      photo: parsed._cv?.photo || '',
      skills: Array.isArray(parsed._cv?.skills) ? parsed._cv.skills : [],
      professional_summary: parsed._cv?.professional_summary || '',
      core_competencies: parsed._cv?.core_competencies || '',
      experience: parsed._cv?.experience || '',
      experience_entries: Array.isArray(parsed._cv?.experience_entries) && parsed._cv.experience_entries.length ? parsed._cv.experience_entries : [{ hospital: '', role: '', specialization: '', from: '', to: '', responsibilities: '' }],
      research_publications: parsed._cv?.research_publications || '',
      presentations: parsed._cv?.presentations || '',
      workshops: parsed._cv?.workshops || '',
      outreach: parsed._cv?.outreach || '',
      personal_details: parsed._cv?.personal_details || '',
      references: parsed._cv?.references || '',
      languages_known: candidate.languages_known || '',
      registration_number: candidate.registration_number || ''
    });
    setEditingId(candidate.id);
    setActiveTab('create');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function saveCandidate(e) {
    e.preventDefault();
    if (!form.name.trim() || !form.contact_number.trim() || !form.email_id.trim()) {
      notify('error', 'Name, contact number aur email required hain.');
      return;
    }
    if (!form.qualification.length) {
      notify('error', 'Kam se kam ek qualification select karein.');
      return;
    }
    const validExperiences = (form.experience_entries || []).filter(x => x.hospital.trim() || x.role.trim() || x.specialization.trim() || x.from.trim() || x.to.trim() || x.responsibilities.trim());
    if (!validExperiences.length || validExperiences.some(x => !x.hospital.trim() || !x.specialization.trim() || !x.from.trim() || !x.to.trim() || !x.responsibilities.trim())) {
      notify('error', 'Professional Experience required hai. Hospital, Specialization, From, To aur Responsibilities fill karein.');
      return;
    }
    const validSkills = (form.skills || []).filter(skill => String(skill.name || '').trim());
    if (!form.photo) {
      setOptionalDetailsOpen(true);
      notify('error', 'Doctor photo upload karna required hai.');
      return;
    }
    if (!form.address.trim() || !form.languages_known.trim() || !form.registration_number.trim()) {
      setOptionalDetailsOpen(true);
      notify('error', 'Address, Languages Known aur Registration Number required hain.');
      return;
    }
    if (!validSkills.length) {
      setOptionalDetailsOpen(true);
      notify('error', 'Kam se kam ek Clinical / Procedural Skill add karein.');
      return;
    }
    setBusy(true);
    const payload = {
      ...form,
      qualification: form.qualification,
      qualification_details: {
        ...parseDetails(form.qualification_details),
        _cv: {
          specialization: form.specialization,
          degree: form.degree,
          photo: form.photo,
          skills: form.skills,
          professional_summary: form.professional_summary,
          core_competencies: form.core_competencies,
          experience: validExperiences.map(x => [x.role, x.hospital, x.specialization, `${x.from} – ${x.to}`, x.responsibilities].filter(Boolean).join(' | ')).join('\n\n'),
          experience_entries: validExperiences,
          research_publications: form.research_publications,
          presentations: form.presentations,
          workshops: form.workshops,
          outreach: form.outreach,
          personal_details: form.personal_details,
          references: form.references
        }
      }
    };
    try {
      if (editingId) await axios.put(`${API_BASE}/candidates/${editingId}`, payload);
      else await axios.post(`${API_BASE}/candidates`, payload);
      notify('success', editingId ? 'Candidate update ho gaya.' : 'Candidate save ho gaya.');
      resetForm();
      await loadCandidates();
    } catch (err) {
      const detail = err.response?.data?.detail;
      notify('error', typeof detail === 'string' ? detail : 'Save nahi hua. Backend validation aur API check karein.');
    } finally { setBusy(false); }
  }

  async function deleteCandidate(id) {
    if (!window.confirm('Kya aap is candidate ko delete karna chahte hain?')) return;
    try {
      await axios.delete(`${API_BASE}/candidates/${id}`);
      if (selected?.id === id) setSelected(null);
      await loadCandidates();
      notify('success', 'Candidate delete ho gaya.');
    } catch { notify('error', 'Candidate delete nahi ho paya.'); }
  }

  async function downloadPDF(candidate) {
    setBusy(true);
    try {
      const response = await axios.post(`${API_BASE}/resumes/pdf`,
        { candidate_id: candidate.id, template_name: template },
        { responseType: 'blob' }
      );
      const url = URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${(candidate.name || 'medical-cv').replace(/[^a-z0-9]/gi, '_')}_CV.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      notify('success', 'CV PDF download ho gaya.');
    } catch (err) {
      notify('error', 'PDF generate nahi hua. Backend ka /api/resumes/pdf endpoint check karein.');
    } finally { setBusy(false); }
  }

  const preview = selected || {
    ...form,
    qualification: qualificationLabel(form.qualification),
    id: null
  };
  const previewEducation = parseDetails(preview.qualification_details);
  // Merge extra CV fields from the form and from saved qualification_details.
  // Avoid self-referencing previewExtra, which caused a runtime ReferenceError
  // and rendered a completely blank page in production.
  const previewExtra = {
    ...(previewEducation._cv || {}),
    ...preview,
    specialization:
      preview.specialization ||
      previewEducation._cv?.specialization ||
      ''
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark"><Stethoscope size={23} /></div>
          <div><strong>MedCV Studio</strong><span>Medical Resume Builder</span></div>
        </div>
        <div className="top-status"><span className="status-dot" /> Resume workspace</div>
      </header>

      <main className="main-wrap">
        <section className="hero">
          <div>
            <div className="eyebrow"><Activity size={15} /> HEALTHCARE RECRUITMENT TOOL</div>
            <h1>Medical CV <em>Resume Builder</em></h1>
            <p>Create, manage and export professional doctor resumes in a few steps.</p>
          </div>
          <div className="hero-icon"><FileText size={42} /></div>
        </section>

        <section className="stats">
          <div className="stat-card"><div className="stat-icon"><Users /></div><div><span>Total Candidates</span><strong>{candidates.length}</strong></div></div>
          <div className="stat-card"><div className="stat-icon green"><FileText /></div><div><span>Resume Templates</span><strong>08</strong></div></div>
          <div className="stat-card"><div className="stat-icon purple"><CheckCircle2 /></div><div><span>Workspace</span><strong>Ready</strong></div></div>
        </section>

        {notice.text && <div className={`notice ${notice.type}`}><AlertCircle size={17} />{notice.text}<button onClick={() => setNotice({ type: '', text: '' })}><X size={16} /></button></div>}

        <nav className="tabs">
          <button className={activeTab === 'create' ? 'active' : ''} onClick={() => setActiveTab('create')}><Plus size={17} /> Create CV</button>
          <button className={activeTab === 'candidates' ? 'active' : ''} onClick={() => setActiveTab('candidates')}><Users size={17} /> Candidates <span className="tab-count">{candidates.length}</span></button>
          <button className={activeTab === 'preview' ? 'active' : ''} onClick={() => setActiveTab('preview')}><Eye size={17} /> CV Preview</button>
        </nav>

        {activeTab === 'create' && (
          <div className="content-grid">
            <section className="panel form-panel">
              <div className="panel-heading">
                <div><span className="section-kicker">CANDIDATE DETAILS</span><h2>{editingId ? 'Edit candidate' : 'Create new CV'}</h2><p>Enter the doctor's information below.</p></div>
                {editingId && <button className="btn-light" onClick={resetForm}><X size={15} /> Cancel edit</button>}
              </div>
              <form onSubmit={saveCandidate}>
                <div className="form-section-title">Personal information</div>
                <div className="field-grid">
                  <label className="field full"><span>Full name <b>*</b></span><input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Dr. Full Name" /></label>
                  <label className="field"><span>Contact number <b>*</b></span><input value={form.contact_number} onChange={e => setForm({ ...form, contact_number: e.target.value })} placeholder="10-digit mobile number" /></label>
                  <label className="field"><span>Email ID <b>*</b></span><input type="email" value={form.email_id} onChange={e => setForm({ ...form, email_id: e.target.value })} placeholder="doctor@example.com" /></label>
                </div>

                <div className="form-section-title qualification-title">Education & qualifications <small>Select all that apply</small></div>
                <div className="qualification-options">
                  {qualifications.map(q => (
                    <button type="button" key={q} onClick={() => toggleQualification(q)} className={`qualification-chip ${(form.qualification || []).includes(q) ? 'chosen' : ''}`}>
                      <span className="check">{(form.qualification || []).includes(q) ? '✓' : '+'}</span>{q}
                    </button>
                  ))}
                </div>
                {(form.qualification || []).map(q => (
                  <div className="education-card" key={q}>
                    <div className="education-heading"><span>{q}</span><small>Education details</small></div>
                    <div className="field-grid">
                      <label className="field"><span>Degree</span><input value={education[q]?.degree || ''} onChange={e => updateEducation(q, 'degree', e.target.value)} placeholder={q === 'MBBS' ? 'e.g. MBBS' : q === 'PG' ? 'e.g. MD, MS, DNB' : 'e.g. DM, MCh, DrNB'} /></label>
                      <label className="field"><span>College / University</span><input value={education[q]?.college || ''} onChange={e => updateEducation(q, 'college', e.target.value)} placeholder="College or university name" /></label>
                      {q !== 'MBBS' && <label className="field"><span>Specialization</span><input value={education[q]?.specialization || ''} onChange={e => updateEducation(q, 'specialization', e.target.value)} placeholder="e.g. General Medicine" /></label>}
                      <label className="field"><span>Passing year</span><input value={education[q]?.year || ''} onChange={e => updateEducation(q, 'year', e.target.value)} placeholder="e.g. 2022" /></label>
                    </div>
                  </div>
                ))}

                <div className="form-section-title">Professional Experience <small>Required</small></div>
                {(form.experience_entries || []).map((entry, index) => <div className="education-card experience-card" key={index}>
                  <div className="education-heading"><span>Experience {index + 1}</span>{(form.experience_entries || []).length > 1 && <button type="button" className="btn-light" onClick={() => removeExperience(index)}>Remove</button>}</div>
                  <div className="field-grid">
                    <label className="field"><span>Hospital / Organization <b>*</b></span><input value={entry.hospital} onChange={e => updateExperience(index, 'hospital', e.target.value)} placeholder="Hospital name" /></label>
                    <label className="field"><span>Designation / Role</span><input value={entry.role} onChange={e => updateExperience(index, 'role', e.target.value)} placeholder="e.g. Senior Resident" /></label>
                    <label className="field"><span>Specialization <b>*</b></span><input value={entry.specialization} onChange={e => updateExperience(index, 'specialization', e.target.value)} placeholder="e.g. General Medicine" /></label>
                    <label className="field"><span>From <b>*</b></span><input value={entry.from} onChange={e => updateExperience(index, 'from', e.target.value)} placeholder="e.g. Jan 2022" /></label>
                    <label className="field"><span>To <b>*</b></span><input value={entry.to} onChange={e => updateExperience(index, 'to', e.target.value)} placeholder="e.g. Present / Dec 2024" /></label>
                    <label className="field full"><span>Responsibilities / Clinical work <b>*</b></span><textarea rows="3" value={entry.responsibilities} onChange={e => updateExperience(index, 'responsibilities', e.target.value)} placeholder="Describe duties, procedures handled, patient care and achievements..." /></label>
                  </div>
                </div>)}
                <button type="button" className="btn-light" onClick={addExperience}>+ Add another experience</button>

                <div className="form-section-title">Required Profile Details <small>All fields required</small></div>
                <div className="field-grid required-profile-fields">
                  <label className="field"><span>Doctor photo <b>*</b></span><input type="file" accept="image/*" onChange={e => handlePhotoUpload(e.target.files?.[0])} /></label>
                  {form.photo && <div className="photo-upload-preview"><img src={form.photo} alt="Doctor portrait preview" /><button type="button" className="btn-light" onClick={() => setForm({ ...form, photo: '' })}>Remove photo</button></div>}
                  <label className="field full"><span>Address <b>*</b></span><textarea rows="2" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} placeholder="City, State, Country" /></label>
                  <label className="field"><span>Languages known <b>*</b></span><input value={form.languages_known} onChange={e => setForm({ ...form, languages_known: e.target.value })} placeholder="Hindi, English..." /></label>
                  <label className="field"><span>Registration number <b>*</b></span><input value={form.registration_number} onChange={e => setForm({ ...form, registration_number: e.target.value })} placeholder="Medical council registration no." /></label>
                </div>
                <div className="form-section-title">Clinical / Procedural Skills <small>Required — add at least one skill</small></div>
                <div className="field-grid">
                  <div className="field full skill-editor">
                    <div className="skill-editor-heading"><strong>Clinical / Procedural Skills <b>*</b></strong><button type="button" className="btn-light" onClick={addSkill}>+ Add skill</button></div>
                    <p className="field-hint">Record the doctor's handling level for each procedure or skill.</p>
                    {(form.skills || []).map((skill, index) => <div className="skill-edit-row" key={index}>
                      <input aria-label="Skill name" value={skill.name || ''} onChange={e => updateSkill(index, 'name', e.target.value)} placeholder="e.g. Phaco" />
                      <select aria-label="Proficiency level" value={skill.proficiency || 'Not handled'} onChange={e => updateSkill(index, 'proficiency', e.target.value)}><option>Independently handled</option><option>Assisted</option><option>Not handled</option></select>
                      <button type="button" className="remove-skill" onClick={() => removeSkill(index)} aria-label="Remove skill">×</button>
                    </div>)}
                    {!(form.skills || []).length && <p className="field-hint">Example: Phaco — Independently handled / Assisted / Not handled.</p>}
                  </div>
                </div>

                <div className="optional-details-panel">
                  <button
                    type="button"
                    className="form-section-title optional-details-toggle"
                    onClick={() => setOptionalDetailsOpen(open => !open)}
                    aria-expanded={optionalDetailsOpen}
                    aria-controls="optional-details-content"
                  >
                    <span>Optional Details</span>
                    <small>{optionalDetailsOpen ? 'Hide optional fields' : 'Click to add more information'}</small>
                    <span className="optional-details-chevron" aria-hidden="true">{optionalDetailsOpen ? '−' : '+'}</span>
                  </button>
                  {optionalDetailsOpen && <div className="field-grid" id="optional-details-content">
                  <label className="field full"><span>Specialization / Department</span><input value={form.specialization} onChange={e => setForm({ ...form, specialization: e.target.value })} placeholder="e.g. ENT & Head-Neck Surgery" /></label>
                  <label className="field"><span>Additional Degree(s) <small>(Optional)</small></span><input value={form.degree} onChange={e => setForm({ ...form, degree: e.target.value })} placeholder="e.g. MD, MS, DNB, DM, MCh" /></label>
                  <label className="field full"><span>Professional summary <small>(Optional)</small></span><textarea rows="4" value={form.professional_summary} onChange={e => setForm({ ...form, professional_summary: e.target.value })} placeholder="Clinical experience, current role, key strengths..." /></label>
                  <label className="field full"><span>Core competencies / Surgical skills <small>(Optional)</small></span><textarea rows="4" value={form.core_competencies} onChange={e => setForm({ ...form, core_competencies: e.target.value })} placeholder="Add one skill or competency per line..." /></label>
                  <label className="field full"><span>Research & publications <small>(Optional)</small></span><textarea rows="3" value={form.research_publications} onChange={e => setForm({ ...form, research_publications: e.target.value })} placeholder="Add publications, one per line..." /></label>
                  <label className="field full"><span>Paper & poster presentations <small>(Optional)</small></span><textarea rows="3" value={form.presentations} onChange={e => setForm({ ...form, presentations: e.target.value })} placeholder="Add presentations, one per line..." /></label>
                  <label className="field full"><span>Workshops, fellowships & CME <small>(Optional)</small></span><textarea rows="3" value={form.workshops} onChange={e => setForm({ ...form, workshops: e.target.value })} placeholder="Add workshops, fellowships or CME, one per line..." /></label>
                  <label className="field full"><span>Outreach & social activities <small>(Optional)</small></span><textarea rows="2" value={form.outreach} onChange={e => setForm({ ...form, outreach: e.target.value })} placeholder="Add activities, one per line..." /></label>
                  <label className="field full"><span>Personal details <small>(Optional)</small></span><textarea rows="2" value={form.personal_details} onChange={e => setForm({ ...form, personal_details: e.target.value })} placeholder="Date of birth, nationality, languages..." /></label>
                  <label className="field full"><span>References <small>(Optional)</small></span><textarea rows="2" value={form.references} onChange={e => setForm({ ...form, references: e.target.value })} placeholder="Name | Designation | Institution | Contact..." /></label>
                  </div>}
                </div>

                <div className="form-actions">
                  <button type="button" className="btn-light" onClick={resetForm}>Clear form</button>
                  <button type="submit" className="btn-primary" disabled={busy}><Save size={17} /> {busy ? 'Saving...' : editingId ? 'Update candidate' : 'Save candidate'}</button>
                </div>
              </form>
            </section>

            <aside className="side-column">
              <div className="panel template-panel">
                <span className="section-kicker">DESIGN</span><h3>Choose resume template</h3>
                <p>Select a professional layout for your PDF.</p>
                <div className="template-list">
                  {templates.map((t, i) => <button key={t} onClick={() => setTemplate(t)} className={`template-option ${template === t ? 'selected' : ''}`}>
                    <div className={`template-thumb thumb-${i}`}><span /><span /><span /></div>
                    <span>{t}<small>{[
                      'Clean & modern',
                      'Traditional layout',
                      'Simple & minimal',
                      'Blue professional',
                      'Premium executive style',
                      'Healthcare-focused design',
                      'Academic & detailed',
                      'Formal monochrome'
                    ][i]}</small></span>
                    <span className="radio">{template === t ? '✓' : ''}</span>
                  </button>)}
                </div>
              </div>
              <div className="tip-card"><div className="tip-icon">✦</div><div><strong>Professional tip</strong><p>Use the doctor's official registration number and verify spelling before exporting the final CV.</p></div></div>
            </aside>
          </div>
        )}

        {activeTab === 'candidates' && (
          <section className="panel candidates-panel">
            <div className="panel-heading list-heading"><div><span className="section-kicker">YOUR DATABASE</span><h2>Saved candidates</h2><p>Manage candidate profiles and export their CVs.</p></div><div className="search-box"><Search size={17} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, email, phone..." /></div></div>
            {filtered.length ? <div className="table-wrap"><table><thead><tr><th>Candidate</th><th>Qualification</th><th>Contact</th><th>Registration no.</th><th>Actions</th></tr></thead><tbody>
              {filtered.map(c => <tr key={c.id}><td><strong>{c.name}</strong><small>{c.email_id}</small></td><td><span className="qual-label">{qualificationLabel(c.qualification)}</span></td><td>{c.contact_number}</td><td>{c.registration_number || '—'}</td><td><div className="row-actions">
                <button title="Preview" onClick={() => { setSelected(c); setActiveTab('preview'); }}><Eye size={16} /></button>
                <button title="Edit" onClick={() => editCandidate(c)}><Edit3 size={16} /></button>
                <button title="Download PDF" onClick={() => downloadPDF(c)}><Download size={16} /></button>
                <button title="Delete" className="danger" onClick={() => deleteCandidate(c.id)}><Trash2 size={16} /></button>
              </div></td></tr>)}
            </tbody></table></div> : <div className="empty-state"><Users size={34} /><strong>No candidates found</strong><p>Add a candidate or change your search.</p><button className="btn-primary" onClick={() => setActiveTab('create')}><Plus size={16} /> Add candidate</button></div>}
          </section>
        )}

        {activeTab === 'preview' && (
          <section className="preview-area">
            <div className="preview-toolbar"><div><span className="section-kicker">LIVE DOCUMENT</span><h2>CV Preview</h2></div><div className="preview-controls">
              <select value={template} onChange={e => setTemplate(e.target.value)}>{templates.map(t => <option key={t}>{t}</option>)}</select>
              {selected?.id && <button className="btn-primary" onClick={() => downloadPDF(selected)} disabled={busy}><Download size={17} /> Download PDF</button>}
            </div></div>
            {!selected && <div className="preview-help">Previewing the details currently entered in the form. Save the candidate to download a PDF.</div>}
            <article className={`resume-paper resume-${templates.indexOf(template)}`}>
              <div className="resume-top"><div><div className="resume-overline">CURRICULUM VITAE</div><h1>{preview.name || 'Doctor Name'}</h1>{previewExtra.specialization && <p className="resume-specialization">{previewExtra.specialization}</p>}<p className="resume-qualification-line">{[preview.qualification, [...normalizeQualifications(preview.qualification)].map(q => previewEducation[q]?.degree).filter(Boolean).join(' · '), previewExtra.degree].filter(Boolean).join(' · ') || 'Medical Professional'}</p></div>{previewExtra.photo ? <img className="resume-doctor-photo" src={previewExtra.photo} alt="Doctor portrait" /> : <div className="resume-symbol"><Stethoscope size={31} /></div>}</div>
              <div className="resume-contact"><span>{preview.email_id || 'Email address'}</span><span>{preview.contact_number || 'Contact number'}</span><span>{preview.address || 'Address'}</span></div>
              <div className="resume-body">
                <section><h3>Professional Profile</h3><p className="placeholder-copy">{preview.name ? `${preview.name} is a medical professional. The education and registration details are listed below.` : 'Candidate profile information will appear here.'}</p></section>
                {previewExtra.professional_summary && <section><h3>Professional Summary</h3><p>{previewExtra.professional_summary}</p></section>}
                {previewExtra.core_competencies && <section><h3>Core Surgical Competencies</h3><p>{previewExtra.core_competencies}</p></section>}
                {(previewExtra.skills || []).filter(skill => skill.name?.trim()).length > 0 && <section><h3>Clinical / Procedural Skills</h3><div className="resume-skills"><div className="resume-skill-row resume-skill-head"><strong>Skill</strong><strong>Proficiency level</strong></div>{previewExtra.skills.filter(skill => skill.name?.trim()).map((skill, index) => <div className="resume-skill-row" key={`${skill.name}-${index}`}><span>{skill.name}</span><span>{skill.proficiency || 'Not handled'}</span></div>)}</div></section>}
                {previewExtra.experience && <section><h3>Professional Experience</h3><p>{previewExtra.experience}</p></section>}
                <section><h3>Education & Qualifications</h3>
                  {normalizeQualifications(preview.qualification).map(q => <div className="resume-education" key={q}>
                    <strong>{q}</strong>
                    <span>{previewEducation[q]?.degree || ''}</span>
                    <span>{previewEducation[q]?.college || 'College details not provided'}</span>
                    <span>{[previewEducation[q]?.specialization, previewEducation[q]?.year].filter(Boolean).join(' • ')}</span>
                  </div>)}
                  {!preview.qualification && <p className="muted">Qualification details will appear here.</p>}
                </section>
                <section><h3>Additional Information</h3><div className="resume-info"><strong>Medical Registration</strong><span>{preview.registration_number || '—'}</span></div><div className="resume-info"><strong>Languages</strong><span>{preview.languages_known || '—'}</span></div></section>
              </div>
              <div className="resume-footer">MEDICAL PROFESSIONAL PROFILE</div>
            </article>
          </section>
        )}
        <footer>MedCV Studio <span>•</span> Medical CV Resume Builder</footer>
      </main>
    </div>
  );
}
