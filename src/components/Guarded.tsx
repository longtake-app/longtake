import { Component, type ErrorInfo, type ReactNode } from 'react'

interface GuardedProperties {
  children: ReactNode
  /** Shown in the place of what broke. */
  instead: ReactNode
}

/** A mistake in one part of the page takes only that part away, never the controls. */
export class Guarded extends Component<GuardedProperties, { isBroken: boolean }> {
  override state = { isBroken: false }

  static getDerivedStateFromError() {
    return { isBroken: true }
  }

  override componentDidCatch(problem: Error, details: ErrorInfo) {
    console.error(problem, details.componentStack)
  }

  override render() {
    return this.state.isBroken ? this.props.instead : this.props.children
  }
}
