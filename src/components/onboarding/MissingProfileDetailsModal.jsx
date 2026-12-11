import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useLocation } from "react-router-dom";
import { toast } from "react-toastify";
import { CheckCircle2, Clock, Loader2, Sparkles, X } from "lucide-react";

import { selectUser } from "@/store/userSlice";
import {
  addProfile,
  selectProfile,
  selectProfileInitialized,
} from "@/store/profileSlice";
import userProfileService from "@/services/auth/userProfileService";
import {
  getMissingAdditionalStudentFields,
  MISSING_PROFILE_PROMPT_INTERVAL_MS,
  normalizeAadharNumber,
  shouldPromptMissingDetails,
  validateAadharField,
} from "@/utils/profileCompletion";

const STORAGE_KEY_PREFIX = "missing_profile_prompt_next_at_";

function getSnoozeStorageKey(userId) {
  return `${STORAGE_KEY_PREFIX}${userId}`;
}

function readNextPromptAt(userId) {
  if (!userId || typeof window === "undefined") return 0;
  try {
    return Number(window.localStorage.getItem(getSnoozeStorageKey(userId)) || 0);
  } catch {
    return 0;
  }
}

function writeNextPromptAt(userId, timestampMs) {
  if (!userId || typeof window === "undefined") return;
  try {
    if (!timestampMs) {
      window.localStorage.removeItem(getSnoozeStorageKey(userId));
    } else {
      window.localStorage.setItem(getSnoozeStorageKey(userId), String(timestampMs));
    }
  } catch {
    // Ignore storage errors
  }
}

/**
 * Prompts existing students at regular intervals to fill missing DVET profile fields
 * (Mother's Name, Religion, Category, Qualification, Aadhar No.) one by one.
 */
export default function MissingProfileDetailsModal() {
  const dispatch = useDispatch();
  const location = useLocation();
  const user = useSelector(selectUser);
  const profile = useSelector(selectProfile);
  const profileInitialized = useSelector(selectProfileInitialized);

  const [isOpen, setIsOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [inputValue, setInputValue] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Snapshot the fields to walk through once the modal opens so step numbers stay stable
  const [sessionFields, setSessionFields] = useState([]);

  const missingFields = useMemo(
    () => getMissingAdditionalStudentFields(profile),
    [profile]
  );

  // Check on mount/route/profile change + regular 60s tick against interval deadline
  useEffect(() => {
    if (!profileInitialized || !user?.$id || !profile?.$id) {
      setIsOpen(false);
      return undefined;
    }

    const evaluatePrompt = () => {
      const nextAt = readNextPromptAt(user.$id);
      const canShow = shouldPromptMissingDetails({
        profile,
        user,
        pathname: location.pathname,
        nowMs: Date.now(),
        nextPromptAt: nextAt,
      });
      if (canShow) {
        const snapshot = getMissingAdditionalStudentFields(profile);
        if (snapshot.length > 0) {
          setSessionFields(snapshot);
          setStepIndex(0);
          setInputValue("");
          setErrorMsg("");
          setIsOpen(true);
        }
      }
    };

    const initialTimer = setTimeout(evaluatePrompt, 2200);
    const intervalTimer = setInterval(evaluatePrompt, 60 * 1000);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(intervalTimer);
    };
  }, [profileInitialized, user, profile, location.pathname]);

  // Close automatically if all missing fields get populated elsewhere
  useEffect(() => {
    if (isOpen && missingFields.length === 0) {
      writeNextPromptAt(user?.$id, 0);
      setIsOpen(false);
    }
  }, [isOpen, missingFields.length, user?.$id]);

  if (!isOpen || !sessionFields.length) return null;

  const currentField = sessionFields[Math.min(stepIndex, sessionFields.length - 1)];
  if (!currentField) return null;

  const isLastStep = stepIndex >= sessionFields.length - 1;
  const progressPct = Math.round(((stepIndex + 1) / sessionFields.length) * 100);

  const handleSnooze = () => {
    if (user?.$id) {
      writeNextPromptAt(user.$id, Date.now() + MISSING_PROFILE_PROMPT_INTERVAL_MS);
    }
    setIsOpen(false);
    toast.info("We will remind you later to complete your remaining details.");
  };

  const handleSkipCurrent = () => {
    setErrorMsg("");
    if (isLastStep) {
      handleSnooze();
      return;
    }
    setStepIndex((prev) => prev + 1);
    setInputValue("");
  };

  const handleSaveAndContinue = async (e) => {
    e.preventDefault();
    if (isSaving || !profile?.$id) return;

    const trimmed = String(inputValue || "").trim();
    if (!trimmed) {
      setErrorMsg(`Please enter ${currentField.label}.`);
      return;
    }

    let finalValue = trimmed;
    if (currentField.key === "aadharNo") {
      const check = validateAadharField(trimmed);
      if (check !== true) {
        setErrorMsg(check);
        return;
      }
      finalValue = normalizeAadharNumber(trimmed);
    }

    setErrorMsg("");
    setIsSaving(true);
    try {
      const updated = await userProfileService.patchUserProfile(profile.$id, {
        [currentField.key]: finalValue,
      });

      dispatch(addProfile({ data: updated }));

      if (isLastStep) {
        writeNextPromptAt(user?.$id, 0);
        setIsOpen(false);
        toast.success("All profile details saved! Thank you.");
      } else {
        setStepIndex((prev) => prev + 1);
        setInputValue("");
      }
    } catch (err) {
      console.error("Failed to save profile detail:", err);
      setErrorMsg(err?.message || "Could not save right now. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="missing-profile-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-indigo-600 to-blue-600 text-white flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="p-2 rounded-xl bg-white/15 shrink-0 mt-0.5">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 id="missing-profile-modal-title" className="text-sm font-bold">
                Complete Your Trainee Profile
              </h3>
              <p className="text-xs text-indigo-100 mt-0.5">
                Step {stepIndex + 1} of {sessionFields.length} missing detail
                {sessionFields.length > 1 ? "s" : ""}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSnooze}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition-colors"
            title="Remind me later"
            aria-label="Remind me later"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Progress Bar */}
        <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full bg-indigo-600 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Body */}
        <form onSubmit={handleSaveAndContinue} className="p-5 space-y-4">
          <div>
            <label
              htmlFor="missing-profile-field-input"
              className="block text-sm font-bold text-slate-900 dark:text-white"
            >
              {currentField.label}
            </label>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {currentField.helper}
            </p>
          </div>

          {currentField.options && currentField.options.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {currentField.options.map((option) => {
                const selected = inputValue.trim() === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => {
                      setInputValue(option);
                      setErrorMsg("");
                    }}
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors ${
                      selected
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-indigo-50 dark:hover:bg-slate-700"
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          )}

          <div>
            <input
              id="missing-profile-field-input"
              type="text"
              value={inputValue}
              maxLength={currentField.maxLength || 100}
              onChange={(e) => {
                setInputValue(e.target.value);
                if (errorMsg) setErrorMsg("");
              }}
              placeholder={currentField.placeholder}
              autoFocus
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {errorMsg && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400 mt-1.5">
                {errorMsg}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={handleSnooze}
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
            >
              <Clock className="w-3.5 h-3.5" />
              Remind later
            </button>

            <div className="flex items-center gap-2">
              {!isLastStep && (
                <button
                  type="button"
                  onClick={handleSkipCurrent}
                  disabled={isSaving}
                  className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Skip
                </button>
              )}
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-60 transition-colors"
              >
                {isSaving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                {isSaving
                  ? "Saving..."
                  : isLastStep
                    ? "Save & Finish"
                    : "Save & Next"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
