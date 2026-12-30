const ctx = self as unknown as {
  postMessage: (message: unknown) => void;
  onmessage: ((event: MessageEvent) => void) | null;
};

const PYODIDE_BASE = 'https://cdn.jsdelivr.net/pyodide/v0.27.2/full/';

type Incoming =
  | { type: 'init' }
  | { type: 'run'; id: number; userCode: string; testCode: string; stepSlug: string };

let pyodide: any = null;
let initPromise: Promise<any> | null = null;

async function ensurePyodide() {
  if (pyodide) return pyodide;
  if (!initPromise) {
    initPromise = (async () => {
      const mod: any = await import(/* @vite-ignore */ `${PYODIDE_BASE}pyodide.mjs`);
      const instance = await mod.loadPyodide({ indexURL: PYODIDE_BASE });
      instance.setStdout({
        batched: (text: string) => ctx.postMessage({ type: 'stdout', text }),
      });
      instance.setStderr({
        batched: (text: string) => ctx.postMessage({ type: 'stderr', text }),
      });
      pyodide = instance;
      return instance;
    })().catch((error) => {
      initPromise = null;
      throw error;
    });
  }
  return initPromise;
}

const HARNESS = String.raw`
import json as __json
import math as __math
import traceback as __traceback

def __safe(value):
    if value is None or isinstance(value, (bool, int, str)):
        return value
    if isinstance(value, float):
        if value != value or value in (float('inf'), float('-inf')):
            return str(value)
        return value
    return repr(value)

class TestFailure(Exception):
    def __init__(self, expected, actual, message=None):
        self.expected = expected
        self.actual = actual
        super().__init__(message or f"expected {expected!r}, got {actual!r}")

def expect(actual, expected):
    if actual != expected:
        raise TestFailure(expected, actual)
    return True

def expect_close(actual, expected, tol=1e-6):
    try:
        ok = abs(actual - expected) <= tol
    except Exception:
        ok = False
    if not ok:
        raise TestFailure(expected, actual, f"expected {expected!r} +/- {tol}, got {actual!r}")
    return True

def expect_true(condition, message="expected condition to be true"):
    if not condition:
        raise TestFailure(True, condition, message)
    return True

__ns = {
    '__name__': '__main__',
    'math': __math,
    'expect': expect,
    'expect_close': expect_close,
    'expect_true': expect_true,
}
__user_error = None
try:
    exec(compile(__user_code, 'user_code.py', 'exec'), __ns)
except BaseException:
    __user_error = __traceback.format_exc()

__tests = __json.loads(__tests_json)
__results = []
if __user_error is not None:
    for __t in __tests:
        __results.append({
            'name': __t.get('name', 'test'),
            'passed': False,
            'error': __user_error,
        })
else:
    for __t in __tests:
        __local = dict(__ns)
        __name = __t.get('name', 'test')
        try:
            exec(compile(__t.get('code', ''), 'test', 'exec'), __local)
            __results.append({'name': __name, 'passed': True})
        except TestFailure as __exc:
            __results.append({
                'name': __name,
                'passed': False,
                'expected': __safe(__exc.expected),
                'actual': __safe(__exc.actual),
                'error': str(__exc),
            })
        except BaseException:
            __results.append({
                'name': __name,
                'passed': False,
                'error': __traceback.format_exc(),
            })

__json.dumps(__results)
`;

function errorText(error: unknown): string {
  if (error instanceof Error) return error.stack || error.message;
  return String(error);
}

ctx.onmessage = async (event: MessageEvent<Incoming>) => {
  const message = event.data;
  if (!message || typeof message !== 'object') return;

  if (message.type === 'init') {
    try {
      await ensurePyodide();
      ctx.postMessage({ type: 'ready' });
    } catch (error) {
      ctx.postMessage({ type: 'fatal', id: null, error: errorText(error) });
    }
    return;
  }

  if (message.type === 'run') {
    try {
      const py = await ensurePyodide();
      const combined = `${message.userCode}\n${message.testCode}`;
      if (/\b(numpy|np)\b/.test(combined)) {
        await py.loadPackage('numpy');
      }
      py.globals.set('__user_code', message.userCode ?? '');
      py.globals.set('__tests_json', message.testCode ?? '[]');
      const raw = await py.runPythonAsync(HARNESS);
      const results = JSON.parse(String(raw));
      const passed =
        Array.isArray(results) && results.length > 0 && results.every((item) => item.passed);
      ctx.postMessage({ type: 'result', id: message.id, passed, results });
    } catch (error) {
      ctx.postMessage({ type: 'fatal', id: message.id, error: errorText(error) });
    }
  }
};
