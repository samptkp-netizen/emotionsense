import { useState } from "react"
import * as fflate from "fflate"

function parseHealthXML(xmlText) {
  const parser = new DOMParser()
  const doc = parser.parseFromString(xmlText, "text/xml")
  const records = doc.querySelectorAll("Record")

  let heartRates = []
  let steps = []
  let activeEnergy = []

  records.forEach(r => {
    const type = r.getAttribute("type")
    const value = parseFloat(r.getAttribute("value"))
    const date = r.getAttribute("startDate")
    if (type === "HKQuantityTypeIdentifierHeartRate") heartRates.push({ value, date })
    if (type === "HKQuantityTypeIdentifierStepCount") steps.push({ value, date })
    if (type === "HKQuantityTypeIdentifierActiveEnergyBurned") activeEnergy.push({ value, date })
  })

  const avgHR = heartRates.length > 0 ? Math.round(heartRates.slice(-20).reduce((a, b) => a + b.value, 0) / Math.min(heartRates.length, 20)) : null
  const totalSteps = steps.slice(-10).reduce((a, b) => a + b.value, 0)
  const totalEnergy = activeEnergy.slice(-10).reduce((a, b) => a + b.value, 0)

  return { avgHR, totalSteps: Math.round(totalSteps), totalEnergy: Math.round(totalEnergy), hrCount: heartRates.length }
}

export default function App() {
  const [hr, setHr] = useState(75)
  const [hrv, setHrv] = useState(50)
  const [sleep, setSleep] = useState(7)
  const [steps, setSteps] = useState(5000)
  const [uploadStatus, setUploadStatus] = useState("")
  const [realData, setRealData] = useState(null)

  function getStressScore() {
    let score = 0
    if (hr > 100) score += 55
    else if (hr > 85) score += 40
    else if (hr > 75) score += 25
    else if (hr > 65) score += 10

    if (hrv < 25) score += 45
    else if (hrv < 40) score += 35
    else if (hrv < 55) score += 20
    else if (hrv < 70) score += 10

    if (sleep < 5) score += 35
    else if (sleep < 6) score += 25
    else if (sleep < 7) score += 15
    else if (sleep < 8) score += 5

    if (steps < 2500) score += 30
    else if (steps < 5000) score += 20
    else if (steps < 7500) score += 10
    else if (steps < 10000) score += 5

    return Math.min(score, 100)
  }

  function getStatus(score) {
    if (score <= 25) return { label: "Calm", emoji: "🟢", color: "#22c55e", bg: "#052e16", advice: ["Great time to study or focus", "Your body signals look balanced", "Keep your current routine going"] }
    if (score <= 45) return { label: "Mild Stress", emoji: "🟡", color: "#eab308", bg: "#1a1200", advice: ["Take a short walk", "Drink some water", "Do a quick breathing reset"] }
    if (score <= 70) return { label: "Moderate Stress", emoji: "🟠", color: "#f97316", bg: "#1a0a00", advice: ["Take a 10 minute break", "Try box breathing", "Step outside for fresh air"] }
    return { label: "High Stress", emoji: "🔴", color: "#ef4444", bg: "#1a0000", advice: ["Stop and take a full break", "Do breathing exercises now", "Drink water", "Step away from your screen"] }
  }

  function handleFileUpload(e) {
    const file = e.target.files[0]
    if (!file) return
    setUploadStatus("Reading your Apple Health data...")

    const reader = new FileReader()
    reader.onload = (event) => {
      try {
        const buffer = new Uint8Array(event.target.result)
        const decompressed = fflate.unzipSync(buffer)
        
        let xmlContent = null
        for (const filename in decompressed) {
          if (filename.includes("export.xml")) {
            xmlContent = new TextDecoder().decode(decompressed[filename])
            break
          }
        }

        if (!xmlContent) {
          setUploadStatus("Could not find export.xml in your zip file")
          return
        }

        const data = parseHealthXML(xmlContent)
        setRealData(data)

        if (data.avgHR) setHr(data.avgHR)
        if (data.totalSteps) setSteps(Math.min(data.totalSteps, 15000))
        setUploadStatus("Loaded your real Apple Health data!")

      } catch (err) {
        setUploadStatus("Error reading file. Make sure you uploaded export.zip")
      }
    }
    reader.readAsArrayBuffer(file)
  }

  const score = getStressScore()
  const status = getStatus(score)

  return (
    <div style={{ minHeight: "100vh", background: "#0f1117", color: "white", fontFamily: "sans-serif", padding: "30px 20px", maxWidth: "600px", margin: "0 auto" }}>

      <h1 style={{ color: "#a78bfa", fontSize: "2rem", marginBottom: "5px" }}>EmotionSense</h1>
      <p style={{ color: "#666", marginBottom: "30px" }}>Student Stress and Focus Tracker</p>

      <div style={{ background: "#1a1a2e", borderRadius: "15px", padding: "25px", marginBottom: "20px", border: "2px dashed #7c3aed" }}>
        <h3 style={{ color: "#a78bfa", marginBottom: "10px" }}>Upload Apple Health Data</h3>
        <p style={{ color: "#666", fontSize: "0.85rem", marginBottom: "15px" }}>Export from iPhone Health app, tap your profile, then Export All Health Data</p>
        <input type="file" accept=".zip" onChange={handleFileUpload} style={{ color: "#ccc", fontSize: "0.9rem" }} />
        {uploadStatus && <p style={{ marginTop: "12px", color: uploadStatus.includes("Loaded") ? "#22c55e" : "#ef4444" }}>{uploadStatus}</p>}
        {realData && (
          <div style={{ marginTop: "12px", background: "#0f1117", borderRadius: "10px", padding: "12px", fontSize: "0.85rem", color: "#aaa" }}>
            {realData.avgHR && <p>Avg Heart Rate: <strong style={{ color: "white" }}>{realData.avgHR} bpm</strong></p>}
            <p>Recent Steps: <strong style={{ color: "white" }}>{realData.totalSteps.toLocaleString()}</strong></p>
            <p>Active Calories: <strong style={{ color: "white" }}>{realData.totalEnergy} kcal</strong></p>
            {realData.hrCount === 0 && <p style={{ color: "#f97316" }}>No heart rate data found, adjust HR slider manually</p>}
          </div>
        )}
      </div>

      <div style={{ background: "#1a1a2e", borderRadius: "15px", padding: "25px", marginBottom: "20px" }}>
        <h3 style={{ color: "#a78bfa", marginBottom: "20px" }}>Your Readings</h3>
        {[
          { label: "Heart Rate (bpm)", value: hr, set: setHr, min: 50, max: 120, step: 1 },
          { label: "HRV (ms)", value: hrv, set: setHrv, min: 10, max: 100, step: 1 },
          { label: "Sleep Hours", value: sleep, set: setSleep, min: 3, max: 10, step: 0.5 },
          { label: "Daily Steps", value: steps, set: setSteps, min: 500, max: 15000, step: 500 },
        ].map((s) => (
          <div key={s.label} style={{ marginBottom: "18px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
              <span style={{ color: "#ccc" }}>{s.label}</span>
              <span style={{ color: "#a78bfa", fontWeight: "bold" }}>{s.value}</span>
            </div>
            <input type="range" min={s.min} max={s.max} step={s.step} value={s.value}
              onChange={(e) => s.set(Number(e.target.value))}
              style={{ width: "100%", accentColor: "#7c3aed" }} />
          </div>
        ))}
      </div>

      <div style={{ background: status.bg, border: `2px solid ${status.color}`, borderRadius: "15px", padding: "25px", marginBottom: "20px", textAlign: "center" }}>
        <div style={{ fontSize: "3rem", marginBottom: "10px" }}>{status.emoji}</div>
        <div style={{ fontSize: "1.5rem", fontWeight: "bold", color: status.color }}>{status.label}</div>
        <div style={{ fontSize: "2.5rem", fontWeight: "bold", color: "white", margin: "10px 0" }}>{score}<span style={{ fontSize: "1rem", color: "#666" }}>/100</span></div>
        <div style={{ color: "#999", fontSize: "0.9rem" }}>Stress Score</div>
      </div>

      <div style={{ background: "#1a1a2e", borderRadius: "15px", padding: "25px", marginBottom: "20px" }}>
        <h3 style={{ color: "#a78bfa", marginBottom: "15px" }}>Suggestions</h3>
        {status.advice.map((tip, i) => (
          <p key={i} style={{ color: "#ccc", marginBottom: "10px" }}>• {tip}</p>
        ))}
      </div>

      <p style={{ color: "#444", fontSize: "0.8rem", textAlign: "center" }}>
        EmotionSense is a wellness tool, not a medical diagnostic. Always consult a professional for mental health concerns.
      </p>
    </div>
  )
}