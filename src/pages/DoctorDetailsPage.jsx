import { useEffect, useRef, useState } from 'react';
import { apiRequest } from '../lib/apiClient';
import PosterGenerator from '../components/PosterGenerator';
import StudioShell from '../components/StudioShell';
import DoctorSelect from '../components/DoctorSelect';
import { doctorHasMissingRequiredFields } from '../lib/doctorFields';
import styles from './DoctorDetailsPage.module.css';

function formFromDoctor(doc) {
  return {
    dynamicFields: doc?.dynamicFields || {},
    name: doc?.name || '',
    contactnumber: doc?.contactnumber ? String(doc.contactnumber) : '',
    clinicName: doc?.clinicName || '',
    doctorDegree: doc?.doctorDegree || '',
  };
}

export default function DoctorDetailsPage({
  user,
  onLogout,
  onBack,
  onBrandClick,
  onStartNew,
  existingDoctor = null,
  doctorId = null,
  initialStep = 1,
  // Existing-doctor poster page: pick a doctor from a dropdown, then theme + preview.
  pickDoctor = false,
  onPickDoctor,
  onEditDoctor,
}) {
  const [doctor, setDoctor] = useState(existingDoctor);
  const [doctorFields, setDoctorFields] = useState([]);
  // 'loading' until the field config and the full doctor record are in, then 'ready' or 'error'.
  const [loadState, setLoadState] = useState(doctorId ? 'loading' : 'ready');
  const [formData, setFormData] = useState({
    dynamicFields: existingDoctor?.dynamicFields || {},
    name: existingDoctor?.name || '',
    contactnumber: existingDoctor?.contactnumber
      ? String(existingDoctor.contactnumber)
      : '',
    clinicName: existingDoctor?.clinicName || '',
    doctorDegree: existingDoctor?.doctorDegree || '',
  });
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState(existingDoctor?.logo || null);

  // Latest values for the async refresh below, so it never overwrites a photo
  // or details the user has already changed on this screen.
  const initialLogoRef = useRef(existingDoctor?.logo || null);
  const initialFormRef = useRef(null);
  const latestRef = useRef({ logoFile, logoPreview, formData });
  latestRef.current = { logoFile, logoPreview, formData };
  if (initialFormRef.current === null) initialFormRef.current = formData;

  const editingExisting = Boolean(doctor || existingDoctor || doctorId);

  // Posters page: the doctor can change while the page (and an open poster popup) stays up.
  // Start over from the newly picked doctor; the fetch below then fills in the full record.
  const shownDoctorIdRef = useRef(doctorId);
  useEffect(() => {
    if (!pickDoctor || shownDoctorIdRef.current === doctorId) return;
    shownDoctorIdRef.current = doctorId;
    const form = formFromDoctor(existingDoctor);
    const logo = existingDoctor?.logo || null;
    initialFormRef.current = form;
    initialLogoRef.current = logo;
    latestRef.current = { logoFile: null, logoPreview: logo, formData: form };
    setDoctor(existingDoctor);
    setFormData(form);
    setLogoFile(null);
    setLogoPreview(logo);
    setLoadState(doctorId ? 'loading' : 'ready');
  }, [pickDoctor, doctorId, existingDoctor]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const fieldsRes = await apiRequest('/doctor-fields');
        if (!cancelled && fieldsRes?.fields) setDoctorFields(fieldsRes.fields);
      } catch (err) {
        console.warn('Could not load fields:', err);
      }

      // Always reload: the doctor passed in may be an older copy (e.g. from
      // before the photo was changed on the profile page).
      if (!doctorId) return;

      try {
        const res = await apiRequest(`/doctors/${doctorId}`);
        if (cancelled) return;
        if (!res?.doctor) {
          setLoadState('error');
          return;
        }
        const latest = latestRef.current;
        setDoctor(res.doctor);
        if (latest.formData === initialFormRef.current) {
          setFormData({
            dynamicFields: res.doctor.dynamicFields || {},
            name: res.doctor.name || '',
            contactnumber: res.doctor.contactnumber
              ? String(res.doctor.contactnumber)
              : '',
            clinicName: res.doctor.clinicName || '',
            doctorDegree: res.doctor.doctorDegree || '',
          });
        }
        if (!latest.logoFile && latest.logoPreview === initialLogoRef.current) {
          setLogoPreview(res.doctor.logo || null);
        }
        setLoadState('ready');
      } catch (err) {
        console.warn('Could not load doctor for poster:', err);
        if (!cancelled) setLoadState('error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [doctorId, existingDoctor?.id]);

  const handleAutoSave = async (currentFormData, currentLogoFile, posterBlob, saveMeta) => {
    const name = currentFormData?.name?.trim() || formData.name?.trim();
    const contactnumber =
      currentFormData?.contactnumber?.trim() || formData.contactnumber?.trim();
    const clinicName =
      currentFormData?.clinicName?.trim() || formData.clinicName?.trim();
    const doctorDegree =
      currentFormData?.doctorDegree?.trim() || formData.doctorDegree?.trim();
    const file = currentLogoFile !== undefined ? currentLogoFile : logoFile;

    if (!name && !contactnumber && !clinicName && !doctorDegree) {
      return { success: true };
    }

    const data = new FormData();
    if (name) data.append('name', name);
    if (contactnumber) data.append('contactnumber', contactnumber);
    if (clinicName) data.append('clinicName', clinicName);
    if (doctorDegree) data.append('doctorDegree', doctorDegree);
    if (doctor?.id) data.append('doctorId', doctor.id);
    if (!doctor?.id && user?.id) data.append('ownerUserId', user.id);
    data.append('countDownload', 'true');

    if (logoPreview && typeof logoPreview === 'string' && logoPreview.startsWith('data:')) {
      data.append('logo', logoPreview);
    } else if (file) {
      data.append('logo', file);
    }
    if (posterBlob) {
      const ext = posterBlob.type && posterBlob.type.includes('video') ? 'mp4' : 'jpg';
      data.append('poster', posterBlob, `poster.${ext}`);
      if (saveMeta?.kind) data.append('posterKind', saveMeta.kind);
      if (saveMeta?.label) data.append('posterLabel', saveMeta.label);
      if (saveMeta?.month) data.append('posterMonth', saveMeta.month);
    }
    if (saveMeta?.kind) {
      data.append('posterKind', saveMeta.kind);
    }
    
    data.append('dynamicFields', JSON.stringify(currentFormData?.dynamicFields || formData.dynamicFields || {}));

    try {
      const result = await apiRequest('/doctors', {
        method: 'POST',
        body: data,
      });
      if (result?.doctor) {
        setDoctor(result.doctor);
        setLogoFile(null);
        if (result.doctor.logo) {
          setLogoPreview(result.doctor.logo);
        }
      }
      return { success: true };
    } catch (err) {
      console.warn('Auto-save background sync notice:', err);
      return { success: false, error: err };
    }
  };

  // Saves the Details step: creates a new doctor, or updates an existing one
  // (so a changed photo or details are stored before moving to the design step).
  const handleSaveDoctorInitial = async () => {
    const name = formData.name?.trim();
    const contactnumber = formData.contactnumber?.trim();
    const clinicName = formData.clinicName?.trim();
    const doctorDegree = formData.doctorDegree?.trim();

    const data = new FormData();
    if (name) data.append('name', name);
    if (contactnumber) data.append('contactnumber', contactnumber);
    if (clinicName) data.append('clinicName', clinicName);
    if (doctorDegree) data.append('doctorDegree', doctorDegree);
    if (doctor?.id) data.append('doctorId', doctor.id);
    else if (user?.id) data.append('ownerUserId', user.id);
    data.append('dynamicFields', JSON.stringify(formData.dynamicFields || {}));

    if (logoPreview && typeof logoPreview === 'string' && logoPreview.startsWith('data:')) {
      data.append('logo', logoPreview);
    } else if (logoFile) {
      data.append('logo', logoFile);
    }

    try {
      const result = await apiRequest('/doctors', {
        method: 'POST',
        body: data,
      });
      if (result?.doctor) {
        setDoctor(result.doctor);
        setLogoFile(null);
        if (result.doctor.logo) {
          setLogoPreview(result.doctor.logo);
        }
      }
      return { success: true };
    } catch (err) {
      console.error('Failed to save doctor initially:', err);
      return { success: false, error: err.message || 'Failed to save doctor.' };
    }
  };

  // Only show a doctor once its record (with a name) is known.
  const selectedDoctor = !doctorId
    ? null
    : [doctor, existingDoctor].find((d) => d?.name && String(d.id) === String(doctorId)) || null;

  const posterGenerator = (
    <PosterGenerator
      formData={formData}
      setFormData={setFormData}
      formFieldConfig={doctorFields}
      logoFile={logoFile}
      setLogoFile={setLogoFile}
      logoPreview={logoPreview}
      setLogoPreview={setLogoPreview}
      onAutoSave={handleAutoSave}
      onSaveDoctorInitial={handleSaveDoctorInitial}
      doctor={doctor}
      initialStep={initialStep}
      previewOnly={pickDoctor}
      downloadLockedMessage={
        pickDoctor && !doctorId ? 'Select a doctor to download'
          : pickDoctor && loadState === 'loading' ? 'Loading doctor…' : ''
      }
      modalDoctorPicker={pickDoctor ? (
        <DoctorSelect value={selectedDoctor} onChange={onPickDoctor} variant="modal" />
      ) : null}
      heading={pickDoctor ? null : (
        <div className={styles.hero}>
          {!editingExisting && <p className={styles.eyebrow}>New doctor</p>}
          <h1 className={styles.heroTitle}>
            {editingExisting ? 'Create poster' : 'Doctor details'}
          </h1>
          <p className={styles.heroSub}>
            {editingExisting
              ? `Working on ${doctor?.name || existingDoctor?.name || 'this doctor'}`
              : 'Fill in the profile and generate a poster'}
          </p>
        </div>
      )}
    />
  );

  if (pickDoctor) {
    const selected = selectedDoctor;
    const incomplete =
      loadState === 'ready' && selected && doctorHasMissingRequiredFields(doctorFields, selected);

    let body;
    if (!doctorId) {
      // No doctor yet: themes and posters still show, with the details area left blank.
      body = posterGenerator;
    } else if (loadState === 'loading') {
      // Keep the posters up (downloads wait) so a doctor switch doesn't close an open popup.
      body = posterGenerator;
    } else if (loadState === 'error') {
      body = <p className={styles.pickHint}>Could not load this doctor. Please pick again.</p>;
    } else if (incomplete) {
      body = (
        <div className={styles.pickNotice} role="alert">
          <span>{selected.name}&apos;s profile is missing some required details.</span>
          <button
            type="button"
            className={styles.pickNoticeBtn}
            onClick={() => onEditDoctor?.(selected, { showMissing: true })}
          >
            Complete details
          </button>
        </div>
      );
    } else {
      body = posterGenerator;
    }

    return (
      <StudioShell
        user={user}
        onLogout={onLogout}
        onBrandClick={onBrandClick || onStartNew}
        onBack={onBack}
        backLabel="Back"
      >
        <div className={styles.pickHead}>
          <div className={styles.pickRow}>
            <h1 className={styles.pickTitle}>Posters for</h1>
            <div className={styles.pickBar}>
              <DoctorSelect value={selected} onChange={onPickDoctor} variant="hero" />
            </div>
          </div>
          <p className={styles.pickMeta}>
            {selected
              ? [selected.doctorDegree, selected.clinicName].filter(Boolean).join(' · ') || 'Doctor'
              : 'Select a doctor to fill their details into the posters'}
            {selected && loadState === 'ready' && !incomplete && onEditDoctor ? (
              <button
                type="button"
                className={styles.switchLink}
                onClick={() => onEditDoctor(selected)}
              >
                Edit doctor details
              </button>
            ) : null}
          </p>
        </div>

        {body}
      </StudioShell>
    );
  }

  return (
    <StudioShell
      user={user}
      onLogout={onLogout}
      onBrandClick={onBrandClick || onStartNew}
      onBack={onBack}
      backLabel="Back"
    >
      {posterGenerator}
    </StudioShell>
  );
}
