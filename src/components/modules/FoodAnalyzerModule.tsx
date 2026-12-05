import React, { useMemo, useRef, useState } from 'react';
import { Camera, Upload, Sparkles, AlertCircle, ShieldAlert } from 'lucide-react';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../../firebase/config.ts';
import { useAuth } from '../../contexts/AuthContext.tsx';
import { useData } from '../../contexts/DataContext.tsx';
import { calculateAgeInDays } from '../../utils/whoGrowthStandards.ts';
import { requestFoodImageAnalysis, type AnalyzedFoodResponse } from '../../services/apiClient.ts';
import { makeSafeId, saveFoodAnalysis } from '../../services/firestoreService.ts';
import type { FoodAnalysisRecord } from '../../types/index.ts';

export function FoodAnalyzerModule() {
  const { firebaseUser, profile, isSandboxMode } = useAuth();
  const { childrenList, foodAnalyses, setLocalFoodAnalyses, refreshData } = useData();

  const [selectedChildId, setSelectedChildId] = useState(childrenList[0]?.childId || '');
  const activeChild = useMemo(
    () => childrenList.find((c) => c.childId === selectedChildId) || childrenList[0] || null,
    [childrenList, selectedChildId],
  );

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<'image/jpeg' | 'image/png' | 'image/webp'>('image/jpeg');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [notes, setNotes] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<AnalyzedFoodResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4.5 * 1024 * 1024) {
      setError('Please choose an image smaller than 4.5 MB.');
      return;
    }
    const validMime =
      file.type === 'image/png'
        ? 'image/png'
        : file.type === 'image/webp'
          ? 'image/webp'
          : 'image/jpeg';
    setMimeType(validMime);
    setSelectedFile(file);
    setError(null);
    setResult(null);

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      setPreviewUrl(dataUrl);
      const base64 = dataUrl.split(',')[1] || '';
      setImageBase64(base64);
    };
    reader.readAsDataURL(file);
  };

  const startCamera = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 100);
    } catch {
      setError('Camera access is unavailable or denied. You can upload an image file instead.');
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth || 640;
    canvas.height = videoRef.current.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    setPreviewUrl(dataUrl);
    setImageBase64(dataUrl.split(',')[1] || '');
    setMimeType('image/jpeg');
    setSelectedFile(null);
    stopCamera();
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraActive(false);
  };

  const handleAnalyze = async () => {
    setError(null);
    if (!activeChild) {
      setError('Please select a registered child first.');
      return;
    }
    if (activeChild.consentStatus !== 'granted') {
      setError(
        'Guardian consent must be granted on the child profile before uploading and analyzing food photographs.',
      );
      return;
    }
    if (!imageBase64) {
      setError('Please upload or capture a meal photograph first.');
      return;
    }
    if (isSandboxMode || !firebaseUser) {
      setError('Sign in with your verified account to run live Gemini Vision food photo analysis.');
      return;
    }

    setAnalyzing(true);
    try {
      const ageMonths = Math.floor(calculateAgeInDays(activeChild.dateOfBirth) / 30.4375);
      const res = await requestFoodImageAnalysis({
        childId: activeChild.childId,
        ageMonths,
        imageBase64,
        mimeType,
        notes: notes.trim() || undefined,
      });
      setResult(res);

      // Save image to Firebase Storage if enabled, and persist analysis record to Firestore
      let imageStoragePath = '';
      let imageUrl = '';
      const analysisId = makeSafeId('fa');
      try {
        const storagePath = `food_analyses/${firebaseUser.uid}/${activeChild.childId}/${analysisId}.jpg`;
        const storageRef = ref(storage, storagePath);
        const blob =
          selectedFile ||
          (await (await fetch(previewUrl!)).blob());
        await uploadBytes(storageRef, blob, { contentType: mimeType });
        imageStoragePath = storagePath;
        imageUrl = await getDownloadURL(storageRef);
      } catch {
        // Storage bucket may require activation in console; continue saving structured Firestore analysis
      }

      const record: Omit<FoodAnalysisRecord, 'createdAt'> = {
        analysisId,
        childId: activeChild.childId,
        centreId: activeChild.centreId,
        parentId: activeChild.parentId || '',
        workerIds: activeChild.workerIds || [firebaseUser.uid],
        uploadedBy: firebaseUser.uid,
        imageStoragePath,
        imageUrl,
        identifiedItems: res.identifiedItems,
        missingFoodGroups: res.missingFoodGroups,
        suggestedAdditions: res.suggestedAdditions,
        confidenceLevel: res.confidenceLevel,
        uncertaintyNote: res.uncertaintyNote,
        disclaimer: res.disclaimer,
        isDemo: false,
      };

      await saveFoodAnalysis(record, profile?.role || 'worker');
      await refreshData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Food analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Food Image Nutrition Analyzer</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Identify meal food groups and discover affordable Karnataka additions using Gemini Vision.
          </p>
        </div>
        <select
          value={activeChild?.childId || ''}
          onChange={(e) => setSelectedChildId(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white font-medium"
        >
          {childrenList.map((c) => (
            <option key={c.childId} value={c.childId}>
              {c.name} (Consent: {c.consentStatus})
            </option>
          ))}
        </select>
      </div>

      {/* Mandatory Disclaimer Banner */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3 text-xs text-amber-900">
        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
        <p>
          <strong>Important Notice:</strong> Image-based nutritional estimates are approximate. Actual nutritional content depends on ingredient quantity, preparation and portion size. Food photos are never used to classify a child as malnourished.
        </p>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upload / Camera Column */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 px-4 py-2 bg-[#176B45] text-white text-sm font-medium rounded-lg hover:bg-[#228B5A] cursor-pointer">
              <Upload className="w-4 h-4" />
              Upload Meal Photo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={() => (cameraActive ? stopCamera() : void startCamera())}
              className="inline-flex items-center gap-2 px-4 py-2 border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50"
            >
              <Camera className="w-4 h-4" />
              {cameraActive ? 'Close Camera' : 'Use Camera'}
            </button>
          </div>

          {cameraActive && (
            <div className="space-y-3">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                className="w-full rounded-xl border border-slate-200 bg-black aspect-video object-cover"
              />
              <button
                type="button"
                onClick={capturePhoto}
                className="px-4 py-2 bg-[#228B5A] text-white text-sm font-medium rounded-lg"
              >
                Capture Meal Frame
              </button>
            </div>
          )}

          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Uploaded meal preview"
              referrerPolicy="no-referrer"
              className="w-full h-64 object-cover rounded-xl border border-slate-200"
            />
          ) : (
            <div className="w-full h-56 rounded-xl border border-dashed border-slate-300 bg-[#F7FAF7] flex flex-col items-center justify-center text-slate-500 text-sm p-6 text-center">
              <Upload className="w-8 h-8 mb-2 text-slate-400" />
              <p>Upload or capture a photograph of the child&rsquo;s plate (e.g., rice &amp; dal, ragi porridge).</p>
            </div>
          )}

          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional context (e.g., afternoon Anganwadi lunch)"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />

          <button
            type="button"
            disabled={analyzing || !imageBase64}
            onClick={() => void handleAnalyze()}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#176B45] text-white text-sm font-semibold rounded-lg hover:bg-[#228B5A] disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            {analyzing ? 'Analyzing Meal Image...' : 'Analyze Food Photo'}
          </button>
        </div>

        {/* Results Column */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h3 className="text-base font-bold text-slate-900">Analysis Results</h3>
          {!result ? (
            <p className="text-sm text-slate-500">
              Upload a meal image and click Analyze to view identified food items, food categories, missing food groups, and suggested local additions.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>Confidence Level: <strong className="capitalize">{result.confidenceLevel}</strong></span>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-700">Identified Food Items</p>
                {result.identifiedItems.map((item, idx) => (
                  <div key={idx} className="p-3 bg-[#F7FAF7] border border-slate-200 rounded-lg text-xs">
                    <div className="flex justify-between font-semibold text-slate-900">
                      <span>{item.name} {item.kannadaName ? `(${item.kannadaName})` : ''}</span>
                      <span className="text-[#176B45]">{item.category}</span>
                    </div>
                    <p className="text-slate-600 mt-1">
                      Est. Portion: {item.estimatedPortion} · {item.approxCaloriesRange}
                    </p>
                    <p className="text-slate-500 mt-0.5">{item.keyNutrients}</p>
                  </div>
                ))}
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-700 mb-1">Missing Food Groups</p>
                <p className="text-sm text-amber-800">
                  {result.missingFoodGroups.length ? result.missingFoodGroups.join(' · ') : 'Balanced across major groups'}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-700 mb-1">Suggested Affordable Additions</p>
                <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1">
                  {result.suggestedAdditions.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>

              <p className="text-xs text-slate-500 border-t border-slate-100 pt-3">
                {result.uncertaintyNote}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* History */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-base font-semibold text-slate-900 mb-3">Saved Food Photo Analyses</h3>
        {foodAnalyses.length === 0 ? (
          <p className="text-sm text-slate-500">No saved food analyses yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {foodAnalyses.map((fa) => (
              <div key={fa.analysisId} className="p-4 border border-slate-200 rounded-xl text-xs space-y-1.5">
                <p className="font-semibold text-slate-900">
                  Items: {fa.identifiedItems.map((i) => i.name).join(', ')}
                </p>
                <p className="text-amber-800">
                  Missing: {fa.missingFoodGroups.join(', ') || 'None'}
                </p>
                <p className="text-[#176B45]">
                  Suggestions: {fa.suggestedAdditions.join(' ')}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
