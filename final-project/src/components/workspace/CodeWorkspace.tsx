import { useCallback, useEffect, useRef, useState } from 'react';
import Button from '@/components/stratalui/ui/button';
import type { EditorView as EditorViewType } from '@codemirror/view';
import {
  getStepProgress,
  saveStepProgress,
  type StepProgress,
  type StepStatus,
} from '../../lib/progress';

export interface Props {
  modelSlug: string;
  stepSlug: string;
  stepTitle: string;
  starterCode: string;
  tests: string;
}

interface TestResult {
  name: string;
  passed: boolean;
  expected?: unknown;
  actual?: unknown;
  error?: string;
}

interface OutputLine {
  kind: 'stdout' | 'stderr' | 'error';
  text: string;
}

const RUN_TIMEOUT_MS = 30000;

function formatValue(value: unknown): string {
  if (typeof value === 'string') return JSON.stringify(value);
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

export default function CodeWorkspace({ modelSlug, stepSlug, stepTitle, starterCode, tests }: Props) {
  const [editorReady, setEditorReady] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [runtimeStatus, setRuntimeStatus] = useState<'loading' | 'ready' | 'running' | 'error'>('loading');
  const [runtimeNote, setRuntimeNote] = useState('loading python runtime...');
  const [results, setResults] = useState<TestResult[] | null>(null);
  const [summary, setSummary] = useState('');
  const [output, setOutput] = useState<OutputLine[]>([]);
  const [fatalError, setFatalError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorViewType | null>(null);
  const codeRef = useRef(starterCode);
  const statusRef = useRef<StepStatus>('not_started');
  const saveTimerRef = useRef<number | null>(null);
  const resettingRef = useRef(false);
  const workerRef = useRef<Worker | null>(null);
  const workerReadyRef = useRef(false);
  const pendingRunRef = useRef<{ id: number; timer: number; code: string } | null>(null);
  const runIdRef = useRef(0);
  const runRef = useRef<() => void>(() => {});
  const spawnRef = useRef<() => void>(() => {});

  const spawnWorker = useCallback(() => {
    const previous = workerRef.current;
    if (previous) previous.terminate();
    const worker = new Worker(new URL('../../workers/python.worker.ts', import.meta.url), {
      type: 'module',
    });
    workerRef.current = worker;
    workerReadyRef.current = false;
    setRuntimeStatus('loading');
    setRuntimeNote('loading python runtime...');

    worker.onmessage = (event: MessageEvent) => {
      if (workerRef.current !== worker) return;
      const message = event.data;
      if (!message || typeof message !== 'object') return;

      if (message.type === 'ready') {
        workerReadyRef.current = true;
        setRuntimeStatus('ready');
        setRuntimeNote('python ready');
        return;
      }

      if (message.type === 'stdout' || message.type === 'stderr') {
        setOutput((prev) => [...prev, { kind: message.type, text: String(message.text ?? '') }]);
        return;
      }

      if (message.type === 'result') {
        const pending = pendingRunRef.current;
        if (!pending || pending.id !== message.id) return;
        window.clearTimeout(pending.timer);
        pendingRunRef.current = null;
        const list: TestResult[] = Array.isArray(message.results) ? message.results : [];
        const passed = Boolean(message.passed);
        setResults(list);
        setSummary(
          passed
            ? `all ${list.length} tests passed`
            : `${list.filter((item) => item.passed).length}/${list.length} tests passed`,
        );
        setRuntimeStatus('ready');
        setRuntimeNote('python ready');
        statusRef.current = passed ? 'done' : 'in_progress';
        void saveStepProgress({
          modelSlug,
          stepSlug,
          status: statusRef.current,
          code: pending.code,
        });
        return;
      }

      if (message.type === 'fatal') {
        if (message.id === null || message.id === undefined) {
          workerReadyRef.current = false;
          setRuntimeStatus('error');
          setRuntimeNote('python runtime unavailable');
          setFatalError(String(message.error ?? 'failed to load python runtime'));
          return;
        }
        const pending = pendingRunRef.current;
        if (!pending || pending.id !== message.id) return;
        window.clearTimeout(pending.timer);
        pendingRunRef.current = null;
        setFatalError(String(message.error ?? 'runtime error'));
        setRuntimeStatus('error');
        setRuntimeNote('runtime error');
        statusRef.current = 'in_progress';
        void saveStepProgress({
          modelSlug,
          stepSlug,
          status: statusRef.current,
          code: pending.code,
        });
      }
    };

    worker.onerror = (event) => {
      if (workerRef.current !== worker) return;
      event.preventDefault();
      workerReadyRef.current = false;
      if (pendingRunRef.current) {
        window.clearTimeout(pendingRunRef.current.timer);
        pendingRunRef.current = null;
      }
      setFatalError(event.message || 'worker error');
      setRuntimeStatus('error');
      setRuntimeNote('worker error');
    };

    worker.postMessage({ type: 'init' });
  }, [modelSlug, stepSlug]);

  useEffect(() => {
    spawnRef.current = spawnWorker;
  }, [spawnWorker]);

  const runCode = useCallback(() => {
    const view = viewRef.current;
    if (!view) return;
    if (runtimeStatus === 'error') {
      spawnRef.current();
      return;
    }
    const worker = workerRef.current;
    if (!worker || !workerReadyRef.current || pendingRunRef.current) return;

    const code = view.state.doc.toString();
    codeRef.current = code;
    const id = ++runIdRef.current;
    setOutput([]);
    setResults(null);
    setFatalError(null);
    setSummary('running tests...');
    setRuntimeStatus('running');
    setRuntimeNote('running tests...');
    statusRef.current = 'in_progress';
    void saveStepProgress({ modelSlug, stepSlug, status: 'in_progress', code });

    const timer = window.setTimeout(() => {
      const pending = pendingRunRef.current;
      if (!pending || pending.id !== id) return;
      pendingRunRef.current = null;
      const stuck = workerRef.current;
      workerRef.current = null;
      workerReadyRef.current = false;
      stuck?.terminate();
      setResults(null);
      setSummary('timed out after 30s');
      setFatalError('execution timed out after 30 seconds');
      setOutput((prev) => [
        ...prev,
        {
          kind: 'error',
          text: 'execution timed out after 30s — worker terminated and restarted',
        },
      ]);
      statusRef.current = 'in_progress';
      void saveStepProgress({ modelSlug, stepSlug, status: 'in_progress', code: pending.code });
      spawnRef.current();
    }, RUN_TIMEOUT_MS);

    pendingRunRef.current = { id, timer, code };
    worker.postMessage({ type: 'run', id, userCode: code, testCode: tests, stepSlug });
  }, [modelSlug, stepSlug, tests, runtimeStatus]);

  useEffect(() => {
    runRef.current = runCode;
  }, [runCode]);

  useEffect(() => {
    spawnWorker();
    return () => {
      if (pendingRunRef.current) {
        window.clearTimeout(pendingRunRef.current.timer);
        pendingRunRef.current = null;
      }
      workerRef.current?.terminate();
      workerRef.current = null;
      workerReadyRef.current = false;
    };
  }, [spawnWorker]);

  useEffect(() => {
    let cancelled = false;
    let view: EditorViewType | null = null;
    const container = containerRef.current;
    if (!container) return;

    (async () => {
      const record: StepProgress | null = await getStepProgress(modelSlug, stepSlug);
      const initialCode = record?.code ?? starterCode;
      const initialStatus: StepStatus = record?.status ?? 'not_started';
      codeRef.current = initialCode;
      statusRef.current = initialStatus;

      const [stateMod, viewMod, pythonMod, commandsMod, languageMod, autocompleteMod, highlightMod] =
        await Promise.all([
          import('@codemirror/state'),
          import('@codemirror/view'),
          import('@codemirror/lang-python'),
          import('@codemirror/commands'),
          import('@codemirror/language'),
          import('@codemirror/autocomplete'),
          import('@lezer/highlight'),
        ]);
      if (cancelled) return;

      const { EditorState, Prec } = stateMod;
      const { EditorView, keymap, lineNumbers } = viewMod;
      const { python } = pythonMod;
      const { defaultKeymap, history, historyKeymap, indentWithTab } = commandsMod;
      const {
        HighlightStyle,
        syntaxHighlighting,
        indentOnInput,
        indentUnit,
        bracketMatching,
      } = languageMod;
      const { closeBrackets, closeBracketsKeymap } = autocompleteMod;
      const { tags } = highlightMod;
      const buildTheme = () => {
        const highlight = HighlightStyle.define([
          {
            tag: [tags.keyword, tags.controlKeyword, tags.operatorKeyword, tags.definitionKeyword],
            color: 'var(--code-keyword)',
          },
          { tag: [tags.comment, tags.lineComment, tags.blockComment], color: 'var(--code-comment)', fontStyle: 'italic' },
          { tag: [tags.string, tags.special(tags.string)], color: 'var(--code-string)' },
          { tag: [tags.number, tags.bool, tags.null], color: 'var(--code-number)' },
          { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: 'var(--code-fn)' },
          { tag: [tags.className, tags.typeName, tags.standard(tags.variableName)], color: 'var(--code-builtin)' },
          { tag: [tags.operator, tags.punctuation], color: 'var(--code-operator)' },
          { tag: [tags.tagName], color: 'var(--code-tag)' },
        ]);
        const themeExtension = EditorView.theme(
          {
            '&': { color: 'var(--code-text)', backgroundColor: 'var(--code-bg)' },
            '.cm-content': {
              caretColor: 'var(--code-cursor)',
              fontFamily: 'var(--font-mono)',
              fontSize: '12px',
              lineHeight: '1.65',
              padding: '12px 0',
            },
            '.cm-scroller': {
              fontFamily: 'var(--font-mono)',
              lineHeight: '1.65',
            },
            '.cm-gutters': {
              backgroundColor: 'var(--code-bg)',
              color: 'var(--code-gutter)',
              borderRight: '1px solid var(--hairline)',
            },
            '.cm-activeLine': { backgroundColor: 'var(--code-active-line)' },
            '.cm-activeLineGutter': { backgroundColor: 'var(--code-active-line)' },
            '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--code-cursor)' },
            '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection':
              { backgroundColor: 'var(--code-selection)' },
            '.cm-matchingBracket': {
              backgroundColor: 'var(--code-matching)',
              outline: '1px solid var(--signal-line)',
            },
            '.cm-nonmatchingBracket': { color: 'var(--signal-ink)' },
          },
        );
        return [themeExtension, syntaxHighlighting(highlight)];
      };

      const saveDebounced = () => {
        if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = window.setTimeout(() => {
          const code = viewRef.current?.state.doc.toString() ?? codeRef.current;
          codeRef.current = code;
          const nextStatus: StepStatus =
            statusRef.current === 'done' ? 'done' : 'in_progress';
          statusRef.current = nextStatus;
          void saveStepProgress({ modelSlug, stepSlug, status: statusRef.current, code });
        }, 400);
      };

      const state = EditorState.create({
        doc: initialCode,
        extensions: [
          lineNumbers(),
          history(),
          bracketMatching(),
          closeBrackets(),
          indentOnInput(),
          indentUnit.of('    '),
          EditorState.tabSize.of(4),
          buildTheme(),
          python(),
          EditorView.lineWrapping,
          Prec.high(
            keymap.of([
              {
                key: 'Mod-Enter',
                run: () => {
                  runRef.current();
                  return true;
                },
              },
            ]),
          ),
          keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab]),
          EditorView.updateListener.of((update: any) => {
            if (!update.docChanged || resettingRef.current) return;
            codeRef.current = update.state.doc.toString();
            saveDebounced();
          }),
        ],
      });

      view = new EditorView({ state, parent: container });
      viewRef.current = view;
      setEditorReady(true);

    })().catch((error) => {
      if (!cancelled) setEditorError(error instanceof Error ? error.message : String(error));
    });

    return () => {
      cancelled = true;
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      view?.destroy();
      viewRef.current = null;
    };
  }, [modelSlug, stepSlug, starterCode]);

  const resetStarter = () => {
    const view = viewRef.current;
    if (!view) return;
    resettingRef.current = true;
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: starterCode } });
    resettingRef.current = false;
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    codeRef.current = starterCode;
    statusRef.current = 'not_started';
    setResults(null);
    setSummary('');
    setOutput([]);
    setFatalError(null);
    void saveStepProgress({ modelSlug, stepSlug, status: 'not_started', code: starterCode });
    view.focus();
  };

  const runDisabled = !editorReady || runtimeStatus === 'loading' || runtimeStatus === 'running';

  return (
    <section className="workspace" aria-label={`${stepTitle} python workspace`}>
      <div className="workspace-bar">
        <span className="workspace-title">workspace / {stepSlug}.py</span>
        <span className="workspace-runtime" data-runtime={runtimeStatus}>
          {runtimeNote}
        </span>
        <span className="workspace-spacer" />
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="workspace-reset"
          onClick={resetStarter}
          disabled={!editorReady}
          ariaLabel="Reset starter code"
        >
          reset starter code
        </Button>
        <Button
          type="button"
          variant="primary"
          size="sm"
          icon={runtimeStatus === 'running' ? undefined : 'play'}
          onClick={runCode}
          disabled={runDisabled}
          loading={runtimeStatus === 'running'}
        >
          {runtimeStatus === 'error' ? 'retry runtime' : 'run tests'}
        </Button>
      </div>

      <div className="workspace-editor">
        {!editorReady && !editorError && <div className="workspace-loading">loading editor...</div>}
        {editorError && <div className="workspace-loading">editor failed to load: {editorError}</div>}
        <div ref={containerRef} className="workspace-cm" />
      </div>

      <div className="workspace-console" role="log" aria-live="polite">
        {output.map((line, index) => (
          <pre key={index} className={`console-line console-${line.kind}`}>
            {line.text}
          </pre>
        ))}
        {fatalError && <pre className="console-line console-error">{fatalError}</pre>}
        {summary && <p className="console-summary">{summary}</p>}
        {!output.length && !fatalError && !summary && (
          <p className="console-hint">
            press ctrl/cmd + enter or run tests. output and test results appear here.
          </p>
        )}
        {results && (
          <ul className="test-list">
            {results.map((result, index) => (
              <li key={`${result.name}-${index}`} className={`test-item ${result.passed ? 'is-pass' : 'is-fail'}`}>
                <div className="test-head">
                  <span className="test-flag">{result.passed ? 'PASS' : 'FAIL'}</span>
                  <span>{result.name}</span>
                </div>
                {!result.passed && (
                  <div className="test-detail">
                    {result.expected !== undefined && (
                      <div>
                        expected: <code>{formatValue(result.expected)}</code>
                      </div>
                    )}
                    {result.actual !== undefined && (
                      <div>
                        actual: <code>{formatValue(result.actual)}</code>
                      </div>
                    )}
                    {result.error && <pre className="test-error">{result.error}</pre>}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
