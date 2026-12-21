import { useState } from "react";
import { otherProviderOf } from "./utils/keyFormat.ts";
import {
  AI_PROVIDERS,
  PROVIDERS,
  aiSettingsSchema,
  type AiProvider,
  type AiSettings,
} from "../../core/index.ts";
import { FieldFrame, inputClass } from "../fields/FieldFrame.tsx";
import { Button } from "../sharedComponents/Button.tsx";
import { KeyGuide } from "./KeyGuide.tsx";

const OTHER_MODEL = "other";

const PROVIDER_LINES: Record<AiProvider, string> = {
  groq: "Recommended: fast, and doesn't keep what you send by default.",
  gemini:
    "Google's models. Read how Google uses what you send on its free plan.",
};

interface KeyFormProps {
  initial: AiSettings | null;
  canRemember: boolean;
  onSave: (settings: AiSettings) => void;
  onCancel?: (() => void) | undefined;
}

interface Problems {
  apiKey?: string;
  model?: string;
}

function problemsOf(settings: AiSettings): Problems {
  const { apiKey, model, provider } = settings;
  const problems: Problems = {};
  const other = otherProviderOf(apiKey, provider);
  if (apiKey === "") {
    problems.apiKey = "Paste your key.";
  } else if (other) {
    problems.apiKey = `This looks like a ${PROVIDERS[other].name} key. Pick ${PROVIDERS[other].name} above, or paste your ${PROVIDERS[provider].name} key.`;
  } else if (!aiSettingsSchema.shape.apiKey.safeParse(apiKey).success) {
    problems.apiKey = "Keys have no spaces or line breaks. Copy it again.";
  }
  if (model === "") problems.model = "Type the model's ID.";
  return problems;
}

export function KeyForm({
  initial,
  canRemember,
  onSave,
  onCancel,
}: KeyFormProps) {
  const [provider, setProvider] = useState<AiProvider>(
    initial?.provider ?? "groq",
  );
  const [apiKey, setApiKey] = useState(initial?.apiKey ?? "");
  const [model, setModel] = useState(
    initial?.model ?? PROVIDERS.groq.defaultModel,
  );
  const { name, defaultModel, fallbackModel } = PROVIDERS[provider];
  const [otherModel, setOtherModel] = useState(
    model !== defaultModel && model !== fallbackModel,
  );
  const [remember, setRemember] = useState(initial?.remember ?? false);
  const [problems, setProblems] = useState<Problems>({});

  // a key goes only to the provider it was pasted for
  function chooseProvider(chosen: AiProvider) {
    const saved = initial?.provider === chosen ? initial : null;
    setProvider(chosen);
    setApiKey(saved?.apiKey ?? "");
    setModel(saved?.model ?? PROVIDERS[chosen].defaultModel);
    setOtherModel(false);
    setProblems({});
  }

  function submit() {
    const settings = {
      provider,
      apiKey: apiKey.trim(),
      model: model.trim(),
      remember,
    };
    const found = problemsOf(settings);
    setProblems(found);
    if (Object.keys(found).length === 0) onSave(settings);
  }

  return (
    <form
      className="space-y-5"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <fieldset>
        <legend className="text-sm font-medium text-stone-800">Provider</legend>
        <p className="text-xs text-stone-500">
          Both are free, and you need only one.
        </p>
        <div className="mt-1 grid gap-2 sm:grid-cols-2">
          {AI_PROVIDERS.map((option) => (
            <label
              key={option}
              className="flex gap-2 rounded-md border border-stone-300 p-3 text-sm has-checked:border-accent-700 has-checked:bg-accent-50"
            >
              <input
                type="radio"
                name="provider"
                className="mt-0.5 self-start accent-accent-700"
                checked={provider === option}
                aria-label={PROVIDERS[option].name}
                aria-describedby={`provider-${option}`}
                onChange={() => {
                  chooseProvider(option);
                }}
              />
              <span>
                <span className="block font-medium text-stone-900">
                  {PROVIDERS[option].name}
                </span>
                <span id={`provider-${option}`} className="text-stone-600">
                  {PROVIDER_LINES[option]}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <KeyGuide provider={provider} />

      <FieldFrame
        label={`${name} key`}
        required
        messages={problems.apiKey === undefined ? [] : [problems.apiKey]}
      >
        {({ id, describedBy, invalid }) => (
          <input
            id={id}
            type="password"
            className={inputClass}
            value={apiKey}
            autoComplete="off"
            spellCheck={false}
            aria-describedby={describedBy}
            aria-invalid={invalid}
            onChange={(event) => {
              setApiKey(event.currentTarget.value);
            }}
          />
        )}
      </FieldFrame>

      <FieldFrame label="Model" required>
        {({ id, describedBy }) => (
          <select
            id={id}
            className={`${inputClass} max-w-80`}
            value={otherModel ? OTHER_MODEL : model}
            aria-describedby={describedBy}
            onChange={(event) => {
              const { value } = event.currentTarget;
              setOtherModel(value === OTHER_MODEL);
              setModel(value === OTHER_MODEL ? "" : value);
            }}
          >
            <option value={defaultModel}>{defaultModel} (recommended)</option>
            <option value={fallbackModel}>{fallbackModel}</option>
            <option value={OTHER_MODEL}>Another model</option>
          </select>
        )}
      </FieldFrame>
      {otherModel && (
        <FieldFrame
          label="Model ID"
          required
          hint={`Exactly as ${name} lists it. Models the app wasn't tried with may give weaker results.`}
          messages={problems.model === undefined ? [] : [problems.model]}
        >
          {({ id, describedBy, invalid }) => (
            <input
              id={id}
              className={`${inputClass} max-w-80`}
              value={model}
              autoComplete="off"
              spellCheck={false}
              aria-describedby={describedBy}
              aria-invalid={invalid}
              onChange={(event) => {
                setModel(event.currentTarget.value);
              }}
            />
          )}
        </FieldFrame>
      )}

      {canRemember && (
        <div className="text-sm">
          <label className="flex items-center gap-2 font-medium text-stone-800">
            <input
              type="checkbox"
              className="accent-accent-700"
              checked={remember}
              aria-describedby="remember-hint"
              onChange={(event) => {
                setRemember(event.currentTarget.checked);
              }}
            />
            Remember my key on this device
          </label>
          <p id="remember-hint" className="mt-1 text-xs text-stone-500">
            Leave it off on a shared computer. Without it, the key is forgotten
            when you close this tab.
          </p>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary">
          Save and test
        </Button>
        {onCancel && (
          <Button variant="quiet" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
