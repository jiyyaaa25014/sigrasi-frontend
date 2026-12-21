import { useEffect, useRef, useState } from 'react'

// Approximate area centers. Addresses can be opened in a map for precise directions.
const locations = [
  { name: 'Kantor Pusat', area: 'Mekar Jaya, Sukmajaya', address: 'Jl. Legong Raya No. 1, Mekar Jaya, Sukmajaya', lat: -6.393, lng: 106.831, aliases: ['legong', 'mekar jaya', 'mekarjaya'] },
  { name: 'Pelayanan Wilayah Barat', area: 'Beji', address: 'Jl. Nusantara Raya No. 74, Beji', lat: -6.371, lng: 106.817, aliases: ['nusantara', 'beji'] },
  { name: 'Pelayanan Wilayah Timur', area: 'Abadijaya, Sukmajaya', address: 'Jl. Kejayaan No. 5, Abadijaya, Sukmajaya', lat: -6.383, lng: 106.849, aliases: ['kejayaan', 'abadijaya'] },
  { name: 'IPA Citayam', area: 'Pancoran Mas', address: 'Area Citayam, Pancoran Mas', lat: -6.437, lng: 106.804, aliases: ['citayam'] },
  { name: 'IPA Duren Seribu', area: 'Bojongsari', address: 'Area Duren Seribu, Bojongsari', lat: -6.391, lng: 106.752, aliases: ['duren seribu'] },
]

const TILE = 256
const initialCenter = { lat: -6.404, lng: 106.806 }

function project(lat, lng, zoom) {
  const scale = TILE * 2 ** zoom
  const sin = Math.sin(Math.max(-85, Math.min(85, lat)) * Math.PI / 180)
  return { x: (lng + 180) / 360 * scale, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale }
}

function unproject(x, y, zoom) {
  const scale = TILE * 2 ** zoom
  return { lng: x / scale * 360 - 180, lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * y / scale))) * 180 / Math.PI }
}

export default function CompanyAreaMap({ findings = [], year }) {
  const mapRef = useRef(null)
  const drag = useRef(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [center, setCenter] = useState(initialCenter)
  const [zoom, setZoom] = useState(12)
  const [selected, setSelected] = useState(0)

  useEffect(() => {
    const element = mapRef.current
    const observer = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const centerPixel = project(center.lat, center.lng, zoom)
  const left = centerPixel.x - size.width / 2
  const top = centerPixel.y - size.height / 2
  const tiles = []
  for (let x = Math.floor(left / TILE); x <= Math.floor((left + size.width) / TILE); x++) {
    for (let y = Math.floor(top / TILE); y <= Math.floor((top + size.height) / TILE); y++) {
      if (x >= 0 && y >= 0 && x < 2 ** zoom && y < 2 ** zoom) tiles.push({ x, y })
    }
  }
  const matches = (location) => findings.filter((finding) => {
    const date = finding.auditDate || finding.createdAt
    return (!date || String(date).slice(0, 4) === String(year)) && location.aliases.some((alias) => String(finding.location || '').toLowerCase().includes(alias))
  })
  const active = locations[selected]
  const activeFindings = matches(active)

  function startDrag(event) {
    if (event.target.closest('button, a')) return
    drag.current = { x: event.clientX, y: event.clientY, origin: centerPixel }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  function moveDrag(event) {
    if (!drag.current) return
    const { x, y, origin } = drag.current
    setCenter(unproject(origin.x - (event.clientX - x), origin.y - (event.clientY - y), zoom))
  }
  function selectLocation(index) {
    setSelected(index)
    const location = locations[index]
    const point = project(location.lat, location.lng, zoom)
    if (point.x < left + 20 || point.x > left + size.width - 20 || point.y < top + 20 || point.y > top + size.height - 20) {
      setCenter({ lat: location.lat, lng: location.lng })
    }
  }

  return <div className="company-map-layout">
    <div>
      <div className="company-map" ref={mapRef} aria-label="Peta area Tirta Asasta Depok, titik perkiraan" onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }}>
        <div className="company-map-tiles" aria-hidden="true">{size.width > 0 && tiles.map(({ x, y }) => <img key={`${zoom}/${x}/${y}`} draggable="false" alt="" src={`https://tile.openstreetmap.org/${zoom}/${x}/${y}.png`} style={{ left: x * TILE - left, top: y * TILE - top }} />)}</div>
        {size.width > 0 && locations.map((location, index) => {
          const point = project(location.lat, location.lng, zoom)
          return <button key={location.name} type="button" className={`company-map-pin ${selected === index ? 'is-selected' : ''}`} style={{ left: point.x - left, top: point.y - top }} onClick={() => selectLocation(index)} title={location.name} aria-label={location.name} aria-pressed={selected === index}>{index + 1}</button>
        })}
        <div className="company-map-controls"><button type="button" aria-label="Perbesar peta" disabled={zoom >= 16} onClick={() => setZoom((z) => z + 1)}>+</button><button type="button" aria-label="Perkecil peta" disabled={zoom <= 10} onClick={() => setZoom((z) => z - 1)}>−</button><button type="button" aria-label="Atur ulang peta" title="Atur ulang peta" onClick={() => { setCenter(initialCenter); setZoom(12) }}>⌂</button></div>
        <a className="company-map-attribution" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>
      </div>
      <p className="company-map-note">Titik menunjukkan perkiraan area. Geser peta untuk menjelajahi.</p>
      <div className="company-map-selection"><strong>{active.name}</strong><span>{active.address}</span><small>{activeFindings.length} temuan dengan lokasi yang cocok pada {year}</small><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${active.address}, Depok`)}`} target="_blank" rel="noreferrer">Cari lokasi di Google Maps ↗</a></div>
    </div>
    <div className="company-map-legend"><strong>LOKASI TIRTA ASASTA</strong>{locations.map((location, index) => <button type="button" key={location.name} className={selected === index ? 'is-selected' : ''} onClick={() => selectLocation(index)}><b>{index + 1}</b><span>{location.name}<small>{location.area}</small></span></button>)}<small className="company-map-sources">Sumber <a href="https://tirtaasastadepok.co.id/kontak-kami" target="_blank" rel="noreferrer">Kontak resmi</a> · <a href="https://nuwsp.web.id/download/report_fa/Laporan%20Bulanan%20FAT%20Depok_Dwi_September%202023.pdf#page=35" target="_blank" rel="noreferrer">Laporan NUWSP</a></small></div>
  </div>
}
