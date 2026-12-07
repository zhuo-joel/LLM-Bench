// 视觉 prompt-token 用例的夹具渲染：把内置的 1024x1024 PNG 按用例要求缩放后转成 base64 data URL。
// 与 KVV 的 PIL resize(NEAREST) 行为对齐（关闭画布平滑）。

import { VISION_FIXTURE_PNG_BASE64 } from './data/vision-fixture';

let cachedImage: HTMLImageElement | null = null;

function loadFixture(): Promise<HTMLImageElement> {
  if (cachedImage) return Promise.resolve(cachedImage);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      cachedImage = img;
      resolve(img);
    };
    img.onerror = () => reject(new Error('内置视觉夹具图片解码失败'));
    img.src = `data:image/png;base64,${VISION_FIXTURE_PNG_BASE64}`;
  });
}

export async function renderVisionFixture(width: number, height: number): Promise<string> {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) {
    throw new Error(`夹具尺寸无效：${width}x${height}`);
  }
  if (width > 4096 || height > 4096) {
    throw new Error(`夹具尺寸超出上限 4096：${width}x${height}`);
  }
  const img = await loadFixture();
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('浏览器不支持 Canvas 2D');
  g.imageSmoothingEnabled = false;
  g.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL('image/png');
}
