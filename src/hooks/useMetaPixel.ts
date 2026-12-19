import { trackCustomMetaPixel, trackMetaPixel } from "../lib/metaPixel";

export function useMetaPixel() {
  const track = (event: string, params?: Record<string, unknown>) => {
    trackMetaPixel(event, params);
  };

  const trackCadastro = () => {
    track("Lead");
    track("CompleteRegistration");
  };

  const trackLogin = () => {
    trackCustomMetaPixel("Login");
  };

  return { track, trackCadastro, trackLogin };
}
