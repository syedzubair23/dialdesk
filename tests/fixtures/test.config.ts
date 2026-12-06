// The config every test runs with (vitest aliases @config here). It is a real deployment's setup on purpose:
// a non-UTC zone, a trunk prefix, a mobile pattern and a long region list exercise every config-driven path.
import { defineConfig } from "@/config/define";

export default defineConfig({
  appName: "Dialdesk",
  tagline: "a calling CRM for small sales and field-service teams",
  timeZone: "Asia/Karachi",
  locale: "en-US",
  currency: { prefix: "Rs" },
  phone: { countryCode: "92", trunkPrefix: "0", mobilePattern: /^03\d{9}$/, mobileHint: "Enter a Pakistani mobile number", placeholder: "03xx-xxxxxxx" },
  region: {
    label: "DISCO", plural: "DISCOs",
    options: ["FESCO", "GEPCO", "HAZECO", "HESCO", "IESCO", "LESCO", "MEPCO", "PESCO", "QESCO", "SEPCO", "TESCO", "K-Electric", "BTPL", "DHA-EME"],
    defaultLeadFilter: "MEPCO",
  },
  size: {
    label: "System size", unit: "kW",
    stops: [0, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200, 300, 500, 1000],
    presets: [["Under 10", "-10"], ["10–25", "10-25"], ["25–50", "25-50"], ["50–100", "50-100"],
      ["100–500", "100-500"], ["500+", "500-"]],
  },
  service: { noun: "wash", plural: "washes" },
  worker: { idLabel: "CNIC", idFormat: "cnic" },
  payments: {
    methods: [{ value: "cash", label: "Cash" }, { value: "jazzcash", label: "JazzCash" }, { value: "easypaisa", label: "Easypaisa" },
      { value: "bank", label: "Bank" }],
  },
});
