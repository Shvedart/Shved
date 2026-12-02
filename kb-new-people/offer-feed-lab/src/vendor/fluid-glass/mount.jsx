import { createRoot } from 'react-dom/client';
import FluidGlass from './FluidGlass';

export function mountGlass(host, texture, waterFill) {
  const root = createRoot(host);
  const draw = (src) => root.render(
    <FluidGlass
      text=""
      src={src}
      shape="blob"
      background="#a6def6"
      color="#b9eaff"
      tint={0.12}
      refraction={0.79}
      dispersion={0.51}
      reflection={0.83}
      interaction="static"
      shadow={0}
      spin={0}
      idle={false}
      morphOnClick={false}
      intro={false}
      maxDevicePixelRatio={1.25}
      waterFill={waterFill}
    />,
  );
  draw(texture);
  return { draw, destroy: () => root.unmount() };
}
