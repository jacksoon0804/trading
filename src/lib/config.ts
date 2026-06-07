import configData from "@/data/config.json";

export function getSiteConfig() {
  return configData;
}

export function getPerformanceStats() {
  return configData.performance;
}

export function getPricing() {
  return configData.pricing;
}

export function getSocialProof() {
  return configData.socialProof;
}

export function getTestimonials() {
  return configData.testimonials;
}

export function getDisclaimer() {
  return configData.disclaimer;
}
