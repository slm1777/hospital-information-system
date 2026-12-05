declare module "cornerstone-core" {
  export interface CornerstoneViewport {
    scale: number;
    translation: { x: number; y: number };
    voi: { windowWidth: number; windowCenter: number };
    [key: string]: unknown;
  }

  export interface CornerstoneImage {
    imageId: string;
    minPixelValue: number;
    maxPixelValue: number;
    slope: number;
    intercept: number;
    windowCenter: number;
    windowWidth: number;
    render: (enabledElement: unknown, invalidated: boolean) => void;
    getPixelData: () => ArrayLike<number>;
    rows: number;
    columns: number;
    height: number;
    width: number;
    color: boolean;
    columnPixelSpacing: number;
    rowPixelSpacing: number;
    invert: boolean;
    sizeInBytes: number;
  }

  export interface Cornerstone {
    enable(element: HTMLElement): void;
    disable(element: HTMLElement): void;
    displayImage(element: HTMLElement, image: CornerstoneImage): void;
    setViewport(element: HTMLElement, viewport: CornerstoneViewport): void;
    getViewport(element: HTMLElement): CornerstoneViewport | undefined;
    renderGrayscaleImage(enabledElement: unknown, invalidated: boolean): void;
    resize(element: HTMLElement, forceFit?: boolean): void;
  }

  const cornerstone: Cornerstone;
  export default cornerstone;
}
