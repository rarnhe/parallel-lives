import type { Frame } from "../domain/story.ts";
export interface Assets {
  names: string[];
  file(path: string): File;
}
export interface Renderer {
  render(frame: Frame, preload: string[]): Promise<void>;
  dispose(): void;
}
export interface Clock {
  now(): number;
}
export interface FrameSink {
  write(index: number): Promise<void>;
}
