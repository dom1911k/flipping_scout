import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Copy, Home } from 'lucide-react';
import { Button, Section } from './ui';

const shortStack = (s: string | undefined, lines = 8) => (s ?? '').split('\n').slice(0, lines).join('\n');

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

interface Props {
  screen: string;
  onHome: () => void;
  children: ReactNode;
}

/** Around each screen: a crash shows a calm card instead of a white page. */
export class ErrorBoundary extends Component<Props, { error: Error | null; component: string; copied: boolean }> {
  state = { error: null as Error | null, component: '', copied: false };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    this.setState({ component: shortStack(info.componentStack ?? '', 6) });
    console.error(`[${this.props.screen}]`, error);
  }

  details() {
    const e = this.state.error;
    return [
      `Screen: ${this.props.screen}`,
      `When: ${new Date().toLocaleString('en-GB')}`,
      `Error: ${e?.message ?? ''}`,
      shortStack(e?.stack, 10),
      this.state.component ? `Components:${this.state.component}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="mx-auto max-w-xl px-[18px] pt-safe pb-28">
        <Section label="Problem" className="mt-8 border-t-2 border-ink">
          <h2 className="text-[26px] leading-tight">This screen hit a problem</h2>
          <p className="text-[16px] leading-relaxed text-ink-soft">
            Nothing you saved is lost. Go back to Today and carry on. If it happens again, tap Copy details and paste them into a
            chat with Claude.
          </p>
          <div className="flex flex-col gap-2">
            <Button onClick={this.props.onHome}>
              <Home size={18} /> Back to Today
            </Button>
            <Button kind="outline" onClick={() => void copy(this.details()).then((ok) => this.setState({ copied: ok }))}>
              <Copy size={18} /> {this.state.copied ? 'Copied' : 'Copy details'}
            </Button>
          </div>
        </Section>
      </div>
    );
  }
}
