// STRATCOM LOGISTICS C2 — 01b-vietnam-vector.js
// Pure Vector Geography for Vietnam, Neighboring Landmasses, Islands, Mountain Ranges, Rivers & Cities.
// Renders at infinite resolution via MapLibre GL WebGL (zero raster pixelation on Retina/Mobile screens).

const VN_VECTOR_DATA = (() => {
  // 1. Vùng lân cận (Lào, Campuchia, Nam Trung Quốc) làm nền tương phản địa lý
  const neighbors = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature', properties: { name: 'ĐÔNG DƯƠNG / LÂN CẬN', kind: 'neighbor' },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [99.5, 24.5], [115.0, 24.5], [115.0, 21.3], [110.8, 21.5], [109.6, 20.2],
            [108.1, 21.5], [106.7, 22.8], [105.2, 23.3], [102.2, 22.6], [102.1, 21.2],
            [103.5, 20.1], [104.2, 19.2], [105.6, 17.6], [106.9, 16.5], [107.6, 14.5],
            [107.3, 12.2], [105.9, 11.4], [104.5, 10.4], [103.2, 10.6], [102.5, 12.0],
            [100.8, 13.0], [99.5, 14.5], [99.5, 24.5]
          ]]
        }
      },
      // Đảo Hải Nam (Trung Quốc)
      {
        type: 'Feature', properties: { name: 'HẢI NAM', kind: 'neighbor' },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [108.65, 19.35], [109.25, 19.95], [110.35, 20.08], [111.02, 19.72],
            [110.72, 18.85], [109.85, 18.25], [108.95, 18.42], [108.65, 19.35]
          ]]
        }
      }
    ]
  };

  // 2. Lãnh thổ Việt Nam (Đất liền + Quần đảo & Đảo chiến lược)
  const vietnamLand = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature', properties: { name: 'VIỆT NAM', kind: 'mainland' },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            // Biên giới phía Bắc (từ Tây Bắc sang Đông Bắc)
            [102.15, 22.40], [102.75, 22.72], [103.40, 22.82], [104.05, 22.58],
            [104.70, 22.92], [105.35, 23.35], [105.85, 22.95], [106.55, 22.88],
            [106.82, 22.12], [107.18, 21.72], [108.05, 21.52],
            // Bờ biển Đông (từ Móng Cái dọc xuống Cà Mau)
            [107.82, 21.25], [107.40, 21.02], [107.06, 20.92], [106.85, 20.72],
            [106.58, 20.50], [106.20, 20.05], [105.92, 19.62], [105.78, 19.12],
            [105.80, 18.75], [106.10, 18.30], [106.46, 17.85], [106.68, 17.46],
            [107.16, 16.95], [107.68, 16.56], [108.12, 16.22], [108.32, 16.12],
            [108.28, 15.96], [108.62, 15.56], [108.92, 15.20], [109.08, 14.55],
            [109.26, 13.80], [109.42, 12.88], [109.25, 12.22], [109.22, 11.95],
            [109.12, 11.55], [108.30, 10.95], [107.75, 10.62], [107.12, 10.35],
            [106.72, 10.05], [106.55, 9.60],  [105.92, 9.18],  [105.18, 8.62],
            [104.78, 8.68],  [104.88, 9.32],  [105.08, 9.95],  [104.48, 10.38],
            // Biên giới Tây Nam & Trường Sơn (Campuchia & Lào)
            [105.12, 10.85], [105.88, 11.08], [106.18, 11.42], [106.85, 11.95],
            [107.42, 12.32], [107.68, 13.55], [107.55, 14.68], [107.32, 15.62],
            [107.02, 16.35], [106.55, 16.72], [105.92, 17.42], [105.32, 18.22],
            [104.22, 19.25], [104.58, 19.95], [103.52, 20.52], [102.85, 21.25],
            [102.15, 22.40]
          ]]
        }
      },
      // Phú Quốc
      {
        type: 'Feature', properties: { name: 'PHÚ QUỐC', kind: 'island' },
        geometry: {
          type: 'Polygon',
          coordinates: [[[103.85, 10.42], [104.04, 10.44], [104.06, 10.08], [103.92, 10.02], [103.85, 10.42]]]
        }
      },
      // Côn Đảo
      {
        type: 'Feature', properties: { name: 'CÔN ĐẢO', kind: 'island' },
        geometry: {
          type: 'Polygon',
          coordinates: [[[106.56, 8.74], [106.66, 8.74], [106.66, 8.64], [106.56, 8.64], [106.56, 8.74]]]
        }
      },
      // Cát Bà
      {
        type: 'Feature', properties: { name: 'CÁT BÀ', kind: 'island' },
        geometry: {
          type: 'Polygon',
          coordinates: [[[106.92, 20.84], [107.08, 20.84], [107.06, 20.72], [106.92, 20.74], [106.92, 20.84]]]
        }
      }
    ]
  };

  // 3. Địa hình Núi cao (Vector Contours — Hoàng Liên Sơn, Trường Sơn, Tây Nguyên)
  const highlands = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature', properties: { name: 'HOÀNG LIÊN SƠN', elev: 'HIGH' },
        geometry: {
          type: 'Polygon',
          coordinates: [[[102.6, 22.3], [104.2, 22.4], [104.8, 21.4], [103.6, 20.8], [102.5, 21.5], [102.6, 22.3]]]
        }
      },
      {
        type: 'Feature', properties: { name: 'TRƯỜNG SƠN BẮC', elev: 'MID' },
        geometry: {
          type: 'Polygon',
          coordinates: [[[104.4, 19.6], [105.2, 19.2], [106.2, 17.5], [107.1, 16.4], [106.6, 16.2], [105.5, 17.6], [104.4, 19.6]]]
        }
      },
      {
        type: 'Feature', properties: { name: 'TÂY NGUYÊN / NGỌC LINH', elev: 'HIGH' },
        geometry: {
          type: 'Polygon',
          coordinates: [[[107.5, 15.6], [108.3, 15.1], [108.6, 12.1], [108.2, 11.6], [107.5, 12.3], [107.7, 14.3], [107.5, 15.6]]]
        }
      },
      {
        type: 'Feature', properties: { name: 'ĐỒNG BẰNG SÔNG HỒNG', elev: 'LOW' },
        geometry: {
          type: 'Polygon',
          coordinates: [[[105.4, 21.3], [106.6, 21.1], [106.6, 20.3], [105.9, 20.1], [105.4, 20.8], [105.4, 21.3]]]
        }
      },
      {
        type: 'Feature', properties: { name: 'ĐỒNG BẰNG SÔNG CỬU LONG', elev: 'LOW' },
        geometry: {
          type: 'Polygon',
          coordinates: [[[105.1, 10.7], [106.6, 10.4], [106.3, 9.5], [105.2, 8.8], [104.9, 9.8], [105.1, 10.7]]]
        }
      }
    ]
  };

  // 4. Hệ thống Sông chính (Vector Lines)
  const rivers = {
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', properties: { name: 'Sông Hồng' }, geometry: { type: 'LineString', coordinates: [[103.97, 22.50], [104.88, 21.72], [105.40, 21.32], [105.85, 21.04], [106.28, 20.42], [106.56, 20.28]] } },
      { type: 'Feature', properties: { name: 'Sông Đà' }, geometry: { type: 'LineString', coordinates: [[102.92, 22.18], [103.85, 21.55], [104.65, 21.05], [105.33, 20.82], [105.40, 21.32]] } },
      { type: 'Feature', properties: { name: 'Sông Cả (Lam)' }, geometry: { type: 'LineString', coordinates: [[104.45, 19.35], [105.15, 18.85], [105.72, 18.68]] } },
      { type: 'Feature', properties: { name: 'Sông Hương' }, geometry: { type: 'LineString', coordinates: [[107.35, 16.32], [107.58, 16.46], [107.65, 16.56]] } },
      { type: 'Feature', properties: { name: 'Sông Thu Bồn / Hàn' }, geometry: { type: 'LineString', coordinates: [[107.88, 15.72], [108.15, 15.88], [108.35, 15.88]] } },
      { type: 'Feature', properties: { name: 'Sông Đồng Nai' }, geometry: { type: 'LineString', coordinates: [[107.45, 11.45], [106.85, 10.95], [106.75, 10.72], [106.95, 10.40]] } },
      { type: 'Feature', properties: { name: 'Sông Tiền' }, geometry: { type: 'LineString', coordinates: [[105.15, 10.88], [105.65, 10.45], [106.35, 10.35], [106.72, 10.18]] } },
      { type: 'Feature', properties: { name: 'Sông Hậu' }, geometry: { type: 'LineString', coordinates: [[105.08, 10.72], [105.45, 10.35], [105.78, 10.03], [106.25, 9.52]] } }
    ]
  };

  // 4b. Tuyến Đường sắt Bắc - Nam (Hà Nội -> Đà Nẵng -> TP.HCM)
  const railways = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'Đường sắt Thống Nhất (Bắc - Nam)' },
        geometry: {
          type: 'LineString',
          coordinates: [
            [105.84, 21.03], [105.97, 20.25], [105.78, 19.81], [105.68, 18.68],
            [106.62, 17.47], [107.10, 16.82], [107.59, 16.46], [108.15, 16.06],
            [108.47, 15.57], [108.79, 15.12], [109.22, 13.78], [109.32, 13.10],
            [109.19, 12.24], [108.99, 11.56], [108.10, 10.93], [106.84, 10.96],
            [106.63, 10.82]
          ]
        }
      }
    ]
  };

  // 5. Thành phố, Đô thị & Quần đảo (Vector Labels)
  const places = {
    type: 'FeatureCollection',
    features: [
      { lat: 21.028, lng: 105.835, name: 'HÀ NỘI', tier: 1 },
      { lat: 20.844, lng: 106.688, name: 'HẢI PHÒNG', tier: 2 },
      { lat: 21.853, lng: 106.761, name: 'LẠNG SƠN', tier: 3 },
      { lat: 22.485, lng: 103.975, name: 'LÀO CAI', tier: 3 },
      { lat: 19.806, lng: 105.785, name: 'THANH HÓA', tier: 2 },
      { lat: 18.679, lng: 105.681, name: 'VINH', tier: 2 },
      { lat: 17.468, lng: 106.622, name: 'ĐỒNG HỚI', tier: 3 },
      { lat: 16.463, lng: 107.590, name: 'HUẾ', tier: 2 },
      { lat: 16.054, lng: 108.202, name: 'ĐÀ NẴNG', tier: 1 },
      { lat: 15.120, lng: 108.792, name: 'QUẢNG NGÃI', tier: 3 },
      { lat: 13.782, lng: 109.219, name: 'QUY NHƠN', tier: 2 },
      { lat: 13.983, lng: 108.000, name: 'PLEIKU', tier: 3 },
      { lat: 12.666, lng: 108.038, name: 'BUÔN MA THUỘT', tier: 3 },
      { lat: 12.245, lng: 109.194, name: 'NHA TRANG', tier: 2 },
      { lat: 11.998, lng: 109.219, name: 'CAM RANH', tier: 2 },
      { lat: 11.940, lng: 108.458, name: 'ĐÀ LẠT', tier: 3 },
      { lat: 10.823, lng: 106.629, name: 'TP. HỒ CHÍ MINH', tier: 1 },
      { lat: 10.346, lng: 107.084, name: 'VŨNG TÀU', tier: 3 },
      { lat: 10.036, lng: 105.786, name: 'CẦN THƠ', tier: 2 },
      { lat: 9.176,  lng: 105.152, name: 'CÀ MAU', tier: 3 },
      { lat: 16.500, lng: 111.650, name: 'QĐ. HOÀNG SA (VN)', tier: 2 },
      { lat: 10.400, lng: 113.800, name: 'QĐ. TRƯỜNG SA (VN)', tier: 2 },
      { lat: 14.800, lng: 111.200, name: 'BIỂN ĐÔNG', tier: 1 }
    ].map(p => ({
      type: 'Feature',
      properties: { name: p.name, tier: p.tier },
      geometry: { type: 'Point', coordinates: [p.lng, p.lat] }
    }))
  };

  return { neighbors, vietnamLand, highlands, rivers, railways, places };
})();
