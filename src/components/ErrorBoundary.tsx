import { Component, type ReactNode } from 'react';

/** Renders `fallback` if a child throws (e.g. no WebGL) — the site keeps working without 3D. */
export class ErrorBoundary extends Component<{ fallback: ReactNode; onError?: (e: unknown) => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    this.props.onError?.(error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}
