"""
Real Vietnam OSM Road Network & Bridge Disruption Routing Engine.
Supports A* shortest path over National Highways (QL1A, QL14, QL5, QL18, QL9, QL19, QL22, QL51...),
Expressways (CT01), Provincial corridors, and Critical Strategic Bridges.
Dynamically handles Flash Flood (Lũ quét) road severing and Bridge Demolition / Engineer Repair.
"""
import heapq
import math
import threading
from typing import Dict, List, Optional, Tuple

from .dem_engine import haversine_km

# ==================== VIETNAM ROAD NETWORK NODES (REAL WGS84 COORDINATES) ====================
ROAD_NODES: Dict[str, Dict] = {
    # --- NORTH ---
    "N_LANGSON":     {"lat": 21.853, "lng": 106.761, "name": "Lạng Sơn (QL1A)"},
    "N_CHILANG":     {"lat": 21.655, "lng": 106.582, "name": "Ải Chi Lăng"},
    "N_KEP":         {"lat": 21.397, "lng": 106.266, "name": "Kép (Bắc Giang)"},
    "N_BACGIANG":    {"lat": 21.273, "lng": 106.195, "name": "TP. Bắc Giang"},
    "N_BACNINH":     {"lat": 21.186, "lng": 106.076, "name": "TP. Bắc Ninh"},
    "N_HANOI_N":     {"lat": 21.105, "lng": 105.825, "name": "Đông Anh - Hà Nội"},
    "N_HANOI":       {"lat": 21.028, "lng": 105.835, "name": "Trung tâm Hà Nội"},
    "N_HOABINH":     {"lat": 20.813, "lng": 105.338, "name": "TP. Hòa Bình (QL6)"},
    "N_LAOCAI":      {"lat": 22.485, "lng": 103.975, "name": "Lào Cai (CT05)"},
    "N_VIETTRI":     {"lat": 21.322, "lng": 105.402, "name": "Việt Trì (QL2)"},
    "N_THAINGUYEN":  {"lat": 21.594, "lng": 105.848, "name": "Thái Nguyên (QL3)"},
    "N_HAIDUONG":    {"lat": 20.937, "lng": 106.315, "name": "Hải Dương (QL5)"},
    "N_HAIPHONG":    {"lat": 20.844, "lng": 106.688, "name": "TP. Hải Phòng"},
    "N_HAIPHONG_P":  {"lat": 20.844, "lng": 106.795, "name": "Quân cảng Hải Phòng"},
    "N_HALONG":      {"lat": 20.959, "lng": 107.044, "name": "Hạ Long (QL18)"},
    "N_CAMPHA":      {"lat": 21.016, "lng": 107.305, "name": "Cẩm Phả"},
    "N_MONGCAI":     {"lat": 21.524, "lng": 107.966, "name": "Móng Cái"},
    "N_NINHBINH":    {"lat": 20.250, "lng": 105.975, "name": "Ninh Bình (QL1A)"},
    "N_THANHHOA":    {"lat": 19.806, "lng": 105.785, "name": "Thanh Hóa (QL1A)"},
    "N_VINH":        {"lat": 18.679, "lng": 105.681, "name": "TP. Vinh (Nghệ An)"},
    "N_HATINH":      {"lat": 18.342, "lng": 105.905, "name": "Hà Tĩnh (QL1A)"},

    # --- NORTH CENTRAL -> CENTRAL (DENSE TACTICAL GRID AROUND DA NANG) ---
    "C_GIANH_N":     {"lat": 17.730, "lng": 106.450, "name": "Bắc Cầu Gianh"},
    "C_DONGHOI":     {"lat": 17.468, "lng": 106.622, "name": "Đồng Hới (Quảng Bình)"},
    "C_DONGHA":      {"lat": 16.816, "lng": 107.100, "name": "Đông Hà (Quảng Trị)"},
    "C_KHESANH":     {"lat": 16.624, "lng": 106.726, "name": "Khe Sanh (QL9)"},
    "C_HUE_N":       {"lat": 16.505, "lng": 107.555, "name": "Bắc TP. Huế"},
    "C_HUE_S":       {"lat": 16.445, "lng": 107.610, "name": "Nam TP. Huế"},
    "C_ALUOI":       {"lat": 16.275, "lng": 107.230, "name": "A Lưới (Đường HCM)"},
    "C_PHULOC":      {"lat": 16.265, "lng": 107.885, "name": "Phú Lộc - Lăng Cô"},
    "C_LASON":       {"lat": 16.340, "lng": 107.765, "name": "La Sơn (CT01)"},
    "C_HAIVAN_S":    {"lat": 16.142, "lng": 108.128, "name": "Liên Chiểu - Nam Hải Vân"},
    "C_HOAKHANH":    {"lat": 16.058, "lng": 108.152, "name": "Hòa Khánh - Liên Chiểu"},
    "C_DANANG_W":    {"lat": 16.035, "lng": 108.175, "name": "BCH SĐ 305 / Sân bay Đà Nẵng"},
    "C_DANANG_C":    {"lat": 16.072, "lng": 108.218, "name": "Trung tâm Đà Nẵng (Tây Sông Hàn)"},
    "C_SONTRA":      {"lat": 16.074, "lng": 108.238, "name": "Sơn Trà (Đông Sông Hàn)"},
    "C_TIENSA":      {"lat": 16.122, "lng": 108.221, "name": "Quân cảng Tiên Sa"},
    "C_NGUHANH":     {"lat": 16.005, "lng": 108.258, "name": "Ngũ Hành Sơn (Ven biển)"},
    "C_CAMLE":       {"lat": 16.012, "lng": 108.198, "name": "Cẩm Lệ (Bắc Cầu Đỏ)"},
    "C_HOAVANG":     {"lat": 15.985, "lng": 108.145, "name": "Hòa Vang / Túy Loan (CT01)"},
    "C_BANA":        {"lat": 16.002, "lng": 108.015, "name": "Hòa Phú - Bà Nà (QL14G)"},
    "C_DAILOC":      {"lat": 15.885, "lng": 108.095, "name": "Đại Lộc (QL14B)"},
    "C_DIENBAN":     {"lat": 15.892, "lng": 108.248, "name": "Điện Bàn (Bắc Thu Bồn)"},
    "C_HOIAN":       {"lat": 15.880, "lng": 108.338, "name": "Hội An (Ven biển)"},
    "C_NAMPHUOC":    {"lat": 15.838, "lng": 108.268, "name": "Nam Phước (Nam Cầu Câu Lâu)"},
    "C_THANHMY":     {"lat": 15.762, "lng": 107.835, "name": "Thạnh Mỹ (Đường HCM)"},
    "C_TAMKY":       {"lat": 15.573, "lng": 108.474, "name": "TP. Tam Kỳ (Quảng Nam)"},
    "C_CHULAI":      {"lat": 15.416, "lng": 108.698, "name": "Chu Lai - Núi Thành"},
    "C_QUANGNGAI":   {"lat": 15.120, "lng": 108.792, "name": "TP. Quảng Ngãi"},
    "C_QUYNHON":     {"lat": 13.782, "lng": 109.219, "name": "TP. Quy Nhơn (Bình Định)"},
    "C_TUYHOA":      {"lat": 13.095, "lng": 109.320, "name": "Tuy Hòa (Phú Yên)"},
    "C_NHATRANG":    {"lat": 12.245, "lng": 109.194, "name": "TP. Nha Trang"},
    "C_CAMRANH":     {"lat": 11.998, "lng": 109.219, "name": "Căn cứ Cam Ranh"},
    "C_PHANRANG":    {"lat": 11.564, "lng": 108.988, "name": "Phan Rang (Ninh Thuận)"},
    "C_PHANTHIET":   {"lat": 10.928, "lng": 108.102, "name": "Phan Thiết (Bình Thuận)"},

    # --- CENTRAL HIGHLANDS (TÂY NGUYÊN - QL14) ---
    "H_KONTUM":      {"lat": 14.354, "lng": 108.007, "name": "TP. Kon Tum (QL14)"},
    "H_PLEIKU":      {"lat": 13.983, "lng": 108.000, "name": "TP. Pleiku (Gia Lai)"},
    "H_BMT":         {"lat": 12.666, "lng": 108.038, "name": "Buôn Ma Thuột (Đắk Lắk)"},
    "H_DALAT":       {"lat": 11.940, "lng": 108.458, "name": "TP. Đà Lạt (QL20)"},
    "H_DONGXOAI":    {"lat": 11.535, "lng": 106.883, "name": "Đồng Xoài (Bình Phước)"},

    # --- SOUTH ---
    "S_DAUGIAY":     {"lat": 10.946, "lng": 107.136, "name": "Ngã tư Dầu Giây (CT01)"},
    "S_BIENHOA":     {"lat": 10.957, "lng": 106.842, "name": "TP. Biên Hòa (AB-BHA)"},
    "S_VUNGTAU":     {"lat": 10.346, "lng": 107.084, "name": "TP. Vũng Tàu (QL51)"},
    "S_HCMC":        {"lat": 10.823, "lng": 106.629, "name": "TP. Hồ Chí Minh"},
    "S_CUCHI":       {"lat": 10.973, "lng": 106.493, "name": "Củ Chi (QL22)"},
    "S_TAYNINH":     {"lat": 11.310, "lng": 106.098, "name": "TP. Tây Ninh"},
    "S_MOCBAI":      {"lat": 11.076, "lng": 106.171, "name": "Cửa khẩu Mộc Bài"},
    "S_MYTHO":       {"lat": 10.360, "lng": 106.360, "name": "Mỹ Tho (Tiền Giang)"},
    "S_MYTHUAN_N":   {"lat": 10.292, "lng": 105.915, "name": "Bắc Cầu Mỹ Thuận"},
    "S_VINHLONG":    {"lat": 10.253, "lng": 105.972, "name": "Vĩnh Long"},
    "S_CANTHO":      {"lat": 10.036, "lng": 105.786, "name": "TP. Cần Thơ"},
    "S_CAMAU":       {"lat": 9.176,  "lng": 105.152, "name": "TP. Cà Mau"},
}

# ==================== ROAD EDGES (u, v, road_code, road_class, speed_kmh, bridge_id, flood_prone) ====================
ROAD_EDGES_DEF: List[Tuple] = [
    # North Backbone
    ("N_LANGSON", "N_CHILANG", "QL1A", "national", 65, None, False),
    ("N_CHILANG", "N_KEP", "QL1A", "national", 70, None, False),
    ("N_KEP", "N_BACGIANG", "QL1A", "expressway", 85, None, False),
    ("N_BACGIANG", "N_BACNINH", "CT01", "expressway", 90, None, False),
    ("N_BACNINH", "N_HANOI_N", "CT01", "expressway", 85, None, False),
    ("N_HANOI_N", "N_HANOI", "QL1A", "expressway", 70, "BRG-NHATTAN", False),
    ("N_LANGSON", "N_THAINGUYEN", "QL1B", "provincial", 50, None, False),
    ("N_THAINGUYEN", "N_HANOI_N", "CT07", "expressway", 85, None, False),
    ("N_LAOCAI", "N_VIETTRI", "CT05", "expressway", 85, None, False),
    ("N_VIETTRI", "N_HANOI_N", "QL2", "national", 65, None, False),
    ("N_HANOI", "N_HOABINH", "QL6", "national", 60, None, False),
    ("N_HANOI", "N_HAIDUONG", "QL5B", "expressway", 95, None, False),
    ("N_HAIDUONG", "N_HAIPHONG", "QL5B", "expressway", 95, None, False),
    ("N_HAIPHONG", "N_HAIPHONG_P", "QL5", "national", 55, "BRG-BINH", False),
    ("N_BACNINH", "N_HALONG", "QL18", "national", 65, None, False),
    ("N_HAIPHONG", "N_HALONG", "CT06", "expressway", 90, "BRG-BINH", False),
    ("N_HALONG", "N_CAMPHA", "QL18", "national", 65, "BRG-BAICHAY", False),
    ("N_CAMPHA", "N_MONGCAI", "CT06", "expressway", 90, None, False),
    ("N_HANOI", "N_NINHBINH", "CT01", "expressway", 95, None, False),
    ("N_NINHBINH", "N_THANHHOA", "CT01", "expressway", 95, None, False),
    ("N_THANHHOA", "N_VINH", "QL1A", "expressway", 90, None, False),
    ("N_VINH", "N_HATINH", "QL1A", "national", 70, None, True),
    ("N_HATINH", "C_GIANH_N", "QL1A", "national", 65, None, True),
    ("C_GIANH_N", "C_DONGHOI", "QL1A", "national", 65, "BRG-GIANH", True),
    ("C_DONGHOI", "C_DONGHA", "QL1A", "national", 70, None, False),
    ("C_DONGHA", "C_KHESANH", "QL9", "national", 55, None, False),
    ("C_DONGHA", "C_HUE_N", "QL1A", "national", 70, None, True),
    ("C_DONGHA", "C_ALUOI", "HCM-W", "provincial", 45, None, False),

    # Hue - Da Nang - Quang Nam Dense Tactical Network
    ("C_HUE_N", "C_HUE_S", "QL1A", "national", 55, "BRG-TRANGTIEN", True),
    ("C_HUE_S", "C_ALUOI", "QL49", "provincial", 45, None, False),
    ("C_HUE_S", "C_PHULOC", "QL1A", "national", 65, None, True),
    ("C_HUE_S", "C_LASON", "CT01", "expressway", 85, None, False),
    ("C_LASON", "C_HOAVANG", "CT01", "expressway", 80, None, False),  # Expressway bypasses Hai Van & floodplains!
    ("C_PHULOC", "C_HAIVAN_S", "QL1A", "mountain_pass", 45, "BRG-HAIVAN", False),
    ("C_HAIVAN_S", "C_HOAKHANH", "QL1A", "national", 65, None, False),
    ("C_HOAKHANH", "C_DANANG_W", "QL1A", "national", 60, None, False),
    ("C_HOAKHANH", "C_DANANG_C", "DT602", "provincial", 55, None, False),
    ("C_HOAKHANH", "C_HOAVANG", "QL14B", "national", 65, None, False),
    ("C_HOAKHANH", "C_BANA", "QL14G", "mountain_pass", 45, None, False),
    ("C_DANANG_W", "C_DANANG_C", "CITY", "provincial", 50, None, False),
    ("C_DANANG_W", "C_CAMLE", "QL1A", "national", 55, None, False),
    ("C_DANANG_C", "C_SONTRA", "CITY", "provincial", 50, "BRG-HAN", False),
    ("C_CAMLE", "C_NGUHANH", "CITY", "provincial", 55, "BRG-RONG", False),
    ("C_SONTRA", "C_TIENSA", "QL14B", "national", 55, None, False),
    ("C_SONTRA", "C_NGUHANH", "DT607", "provincial", 60, None, False),
    ("C_CAMLE", "C_HOAVANG", "QL14B", "national", 60, "BRG-CDO", True),
    ("C_CAMLE", "C_DIENBAN", "QL1A", "national", 65, "BRG-CDO", True),
    ("C_NGUHANH", "C_HOIAN", "DT607", "provincial", 60, None, True),
    ("C_HOAVANG", "C_DAILOC", "QL14B", "national", 60, None, False),
    ("C_HOAVANG", "C_NAMPHUOC", "CT01", "expressway", 90, None, False),  # CT01 high-elevation viaduct bypasses Cầu Đỏ & Câu Lâu!
    ("C_BANA", "C_THANHMY", "QL14G", "mountain_pass", 40, None, False),
    ("C_DAILOC", "C_THANHMY", "QL14B", "national", 55, None, False),
    ("C_ALUOI", "C_THANHMY", "HCM", "national", 50, None, False),
    ("C_DIENBAN", "C_HOIAN", "DT608", "provincial", 50, None, True),
    ("C_DIENBAN", "C_NAMPHUOC", "QL1A", "national", 60, "BRG-CLU", True),
    ("C_HOIAN", "C_TAMKY", "DT129", "provincial", 65, None, True),
    ("C_NAMPHUOC", "C_TAMKY", "QL1A", "national", 70, None, False),
    ("C_NAMPHUOC", "C_CHULAI", "CT01", "expressway", 95, None, False),
    ("C_TAMKY", "C_CHULAI", "QL1A", "national", 70, None, False),
    ("C_CHULAI", "C_QUANGNGAI", "CT01", "expressway", 95, None, False),

    # South Central & Central Highlands
    ("C_THANHMY", "H_KONTUM", "QL14", "national", 55, None, False),
    ("C_QUANGNGAI", "C_QUYNHON", "QL1A", "national", 75, None, False),
    ("C_QUANGNGAI", "H_KONTUM", "QL24", "mountain_pass", 45, None, False),
    ("C_QUYNHON", "H_PLEIKU", "QL19", "national", 55, None, False),
    ("C_QUYNHON", "C_TUYHOA", "QL1A", "national", 75, None, False),
    ("C_TUYHOA", "C_NHATRANG", "QL1A", "national", 75, "BRG-XOMBON", True),
    ("C_NHATRANG", "C_CAMRANH", "QL1A", "national", 75, None, False),
    ("C_NHATRANG", "H_BMT", "QL26", "mountain_pass", 50, None, False),
    ("C_CAMRANH", "C_PHANRANG", "QL1A", "national", 80, None, False),
    ("C_PHANRANG", "H_DALAT", "QL27", "mountain_pass", 45, None, False),
    ("C_PHANRANG", "C_PHANTHIET", "CT01", "expressway", 95, None, False),
    ("C_PHANTHIET", "S_DAUGIAY", "CT01", "expressway", 100, None, False),
    ("H_KONTUM", "H_PLEIKU", "QL14", "national", 65, None, False),
    ("H_PLEIKU", "H_BMT", "QL14", "national", 65, None, False),
    ("H_BMT", "H_DALAT", "QL27", "provincial", 50, None, False),
    ("H_BMT", "H_DONGXOAI", "QL14", "national", 65, None, False),
    ("H_DALAT", "S_DAUGIAY", "QL20", "national", 60, None, False),

    # South & Mekong Delta
    ("S_DAUGIAY", "S_BIENHOA", "CT01", "expressway", 90, None, False),
    ("S_BIENHOA", "S_VUNGTAU", "QL51", "national", 70, None, False),
    ("S_BIENHOA", "S_HCMC", "QL1A", "expressway", 75, "BRG-DONGNAI", False),
    ("H_DONGXOAI", "S_BIENHOA", "DT741", "national", 65, None, False),
    ("H_DONGXOAI", "S_HCMC", "QL13", "national", 65, None, False),
    ("S_HCMC", "S_CUCHI", "QL22", "national", 65, None, False),
    ("S_CUCHI", "S_TAYNINH", "QL22B", "national", 60, None, False),
    ("S_CUCHI", "S_MOCBAI", "QL22", "national", 65, None, False),
    ("S_TAYNINH", "S_MOCBAI", "DT786", "provincial", 55, None, False),
    ("S_HCMC", "S_MYTHO", "CT01", "expressway", 95, None, False),
    ("S_MYTHO", "S_MYTHUAN_N", "CT01", "expressway", 90, None, True),
    ("S_MYTHUAN_N", "S_VINHLONG", "QL1A", "national", 65, "BRG-MYTHUAN", True),
    ("S_VINHLONG", "S_CANTHO", "QL1A", "national", 70, "BRG-CANTHO", True),
    ("S_CANTHO", "S_CAMAU", "QL1A", "national", 65, None, True),
]

# ==================== CRITICAL STRATEGIC BRIDGES & PASSES ====================
DEFAULT_BRIDGES: List[Dict] = [
    {"id": "BRG-HAN",       "name": "Cầu Sông Hàn (Đà Nẵng)",          "road": "Đông-Tây Đà Nẵng", "lat": 16.0725, "lng": 108.2275, "flood_prone": False, "status": "INTACT"},
    {"id": "BRG-RONG",      "name": "Cầu Rồng / Trần Thị Lý",          "road": "Cẩm Lệ - Sơn Trà", "lat": 16.0580, "lng": 108.2285, "flood_prone": False, "status": "INTACT"},
    {"id": "BRG-CDO",       "name": "Cầu Đỏ / Cầu Cẩm Lệ (QL1A)",      "road": "QL1A / QL14B",     "lat": 16.0020, "lng": 108.1890, "flood_prone": True,  "status": "INTACT"},
    {"id": "BRG-CLU",       "name": "Cầu Câu Lâu (Sông Thu Bồn)",      "road": "QL1A Quảng Nam",   "lat": 15.8620, "lng": 108.2580, "flood_prone": True,  "status": "INTACT"},
    {"id": "BRG-HAIVAN",    "name": "Hầm & Đèo Hải Vân (QL1A)",        "road": "QL1A Bắc-Nam",     "lat": 16.1880, "lng": 108.1300, "flood_prone": False, "status": "INTACT"},
    {"id": "BRG-TRANGTIEN", "name": "Cầu Tràng Tiền / Dã Viên (Huế)",  "road": "QL1A Sông Hương",  "lat": 16.4690, "lng": 107.5880, "flood_prone": True,  "status": "INTACT"},
    {"id": "BRG-GIANH",     "name": "Cầu Gianh (Quảng Bình)",          "road": "QL1A Bắc Trung Bộ","lat": 17.7050, "lng": 106.4620, "flood_prone": True,  "status": "INTACT"},
    {"id": "BRG-NHATTAN",   "name": "Cầu Nhật Tân / Thanh Trì (HN)",   "road": "Vành đai Sông Hồng","lat": 21.0840, "lng": 105.8220, "flood_prone": False, "status": "INTACT"},
    {"id": "BRG-BINH",      "name": "Cầu Bính / Bạch Đằng (Hải Phòng)","road": "QL5 / CT06",       "lat": 20.8650, "lng": 106.7150, "flood_prone": False, "status": "INTACT"},
    {"id": "BRG-BAICHAY",   "name": "Cầu Bãi Cháy (Quảng Ninh)",       "road": "QL18 Vịnh Cửa Lục","lat": 20.9610, "lng": 107.0670, "flood_prone": False, "status": "INTACT"},
    {"id": "BRG-XOMBON",    "name": "Cầu Xóm Bóng (Nha Trang)",        "road": "QL1A Khánh Hòa",   "lat": 12.2660, "lng": 109.1960, "flood_prone": True,  "status": "INTACT"},
    {"id": "BRG-DONGNAI",   "name": "Cầu Đồng Nai (QL1A)",             "road": "Biên Hòa - TP.HCM","lat": 10.9030, "lng": 106.8370, "flood_prone": False, "status": "INTACT"},
    {"id": "BRG-MYTHUAN",   "name": "Cầu Mỹ Thuận (Sông Tiền)",        "road": "QL1A ĐBSCL",       "lat": 10.2740, "lng": 105.9010, "flood_prone": True,  "status": "INTACT"},
    {"id": "BRG-CANTHO",    "name": "Cầu Cần Thơ (Sông Hậu)",          "road": "QL1A Cần Thơ",     "lat": 10.0360, "lng": 105.8140, "flood_prone": True,  "status": "INTACT"},
]


class OSMRoutingEngine:
    """
    A* shortest-path road network router with dynamic bridge destruction & Flash Flood severing.
    """

    def __init__(self, initial_bridges: Optional[Dict[str, str]] = None):
        self.nodes = ROAD_NODES
        # Bridge state is mutated from ThreadingHTTPServer worker threads -> guard with a lock
        self._lock = threading.RLock()
        self.bridges: Dict[str, Dict] = {b["id"]: {**b, "hp": 100} for b in DEFAULT_BRIDGES}
        if initial_bridges:
            for bid, st in initial_bridges.items():
                if bid in self.bridges:
                    self.bridges[bid]["status"] = st
                    if st == "DESTROYED":
                        self.bridges[bid]["hp"] = 0
                    elif st == "DAMAGED":
                        self.bridges[bid]["hp"] = 50

        self.adj: Dict[str, List[Dict]] = {nid: [] for nid in self.nodes}
        self.edges: List[Dict] = []

        for idx, (u, v, road_code, road_class, speed_kmh, bridge_id, flood_prone) in enumerate(ROAD_EDGES_DEF):
            nu, nv = self.nodes[u], self.nodes[v]
            dist_km = haversine_km(nu["lat"], nu["lng"], nv["lat"], nv["lng"])
            edge_obj = {
                "id": f"E-{idx:03d}",
                "u": u,
                "v": v,
                "road": road_code,
                "cls": road_class,
                "speed_kmh": speed_kmh,
                "dist_km": round(dist_km, 2),
                "bridge_id": bridge_id,
                "flood_prone": flood_prone,
            }
            self.edges.append(edge_obj)
            self.adj[u].append({**edge_obj, "to": v})
            self.adj[v].append({**edge_obj, "to": u})

    def set_bridge_status(self, bridge_id: str, status: str) -> Optional[Dict]:
        with self._lock:
            b = self.bridges.get(bridge_id)
            if b is None:
                return None
            b["status"] = status
            if status == "DESTROYED":
                b["hp"] = 0
            elif status == "DAMAGED":
                b["hp"] = min(int(b.get("hp", 100)), 50)
            elif status == "INTACT":
                b["hp"] = 100
            return dict(b)

    def damage_bridge(self, bridge_id: str, damage: int) -> Optional[Dict]:
        with self._lock:
            b = self.bridges.get(bridge_id)
            if b is None:
                return None
            if b["status"] == "DESTROYED":
                return dict(b)
            b["hp"] = max(0, int(b.get("hp", 100)) - max(0, int(damage)))
            if b["hp"] <= 0:
                b["status"] = "DESTROYED"
            elif b["hp"] < 65:
                b["status"] = "DAMAGED"
            return dict(b)

    def get_bridges_list(self, weather_state: str = "CLEAR") -> List[Dict]:
        out = []
        with self._lock:
            for b in self.bridges.values():
                eff = b["status"]
                if eff == "INTACT" and weather_state == "FLASH_FLOOD" and b["flood_prone"]:
                    eff = "FLOODED"
                out.append({**b, "effective_status": eff})
        return out

    def nearest_node(self, lat: float, lng: float) -> Tuple[str, float]:
        best_id = ""
        best_d = 1e9
        for nid, n in self.nodes.items():
            d = haversine_km(lat, lng, n["lat"], n["lng"])
            if d < best_d:
                best_d = d
                best_id = nid
        return best_id, best_d

    def _is_edge_blocked(self, edge: Dict, weather_state: str) -> Tuple[bool, str]:
        bid = edge.get("bridge_id")
        if bid and bid in self.bridges:
            b = self.bridges[bid]
            if b["status"] == "DESTROYED":
                return True, f"Cầu bị đánh sập: {b['name']}"
            if weather_state == "FLASH_FLOOD" and b["flood_prone"]:
                return True, f"Ngập lũ quét chia cắt: {b['name']}"
        if weather_state == "FLASH_FLOOD" and edge.get("flood_prone"):
            return True, f"Tuyến {edge['road']} ngập sâu do Lũ quét"
        return False, ""

    def compute_route(self, *args, **kwargs) -> Dict:
        with self._lock:
            return self._compute_route(*args, **kwargs)

    def _compute_route(
        self,
        start_lat: float,
        start_lng: float,
        end_lat: float,
        end_lng: float,
        weather_state: str = "CLEAR",
    ) -> Dict:
        """
        Compute A* road route between two coordinates.
        Returns waypoints [[lat, lng], ...], total road distance, road names, bridges crossed,
        and whether the route was rerouted or completely cut off by floods / destroyed bridges.
        """
        direct_km = haversine_km(start_lat, start_lng, end_lat, end_lng)
        if direct_km < 2.2:
            return {
                "routed": True,
                "cut_off": False,
                "distance_km": round(direct_km, 2),
                "waypoints": [[round(start_lat, 5), round(start_lng, 5)], [round(end_lat, 5), round(end_lng, 5)]],
                "roads": ["Cơ động nội khu"],
                "bridges_crossed": [],
                "detour_reason": "",
            }

        start_node, d_start = self.nearest_node(start_lat, start_lng)
        end_node, d_end = self.nearest_node(end_lat, end_lng)

        if start_node == end_node:
            return {
                "routed": True,
                "cut_off": False,
                "distance_km": round(direct_km, 2),
                "waypoints": [
                    [round(start_lat, 5), round(start_lng, 5)],
                    [round(self.nodes[start_node]["lat"], 5), round(self.nodes[start_node]["lng"], 5)],
                    [round(end_lat, 5), round(end_lng, 5)],
                ],
                "roads": [self.nodes[start_node]["name"]],
                "bridges_crossed": [],
                "detour_reason": "",
            }

        def run_astar(ignore_blocks: bool = False):
            goal = self.nodes[end_node]
            open_heap = [(0.0, 0.0, start_node)]
            g_score: Dict[str, float] = {start_node: 0.0}
            came_from: Dict[str, Tuple[str, Dict]] = {}
            blocked_encountered: List[str] = []

            while open_heap:
                _f, g, cur = heapq.heappop(open_heap)
                if cur == end_node:
                    # Reconstruct path
                    path_nodes = [cur]
                    path_edges = []
                    while cur in came_from:
                        prev, ed = came_from[cur]
                        path_edges.append(ed)
                        path_nodes.append(prev)
                        cur = prev
                    path_nodes.reverse()
                    path_edges.reverse()
                    return path_nodes, path_edges, blocked_encountered

                if g > g_score.get(cur, 1e12):
                    continue

                for ed in self.adj[cur]:
                    if not ignore_blocks:
                        blk, reason = self._is_edge_blocked(ed, weather_state)
                        if blk:
                            if reason and reason not in blocked_encountered:
                                blocked_encountered.append(reason)
                            continue
                    nxt = ed["to"]
                    # Cost in hours (distance / speed)
                    cost = ed["dist_km"] / max(15.0, float(ed["speed_kmh"]))
                    ng = g + cost
                    if ng < g_score.get(nxt, 1e12):
                        g_score[nxt] = ng
                        came_from[nxt] = (cur, ed)
                        h = haversine_km(self.nodes[nxt]["lat"], self.nodes[nxt]["lng"], goal["lat"], goal["lng"]) / 100.0
                        heapq.heappush(open_heap, (ng + h, ng, nxt))

            return None, None, blocked_encountered

        path_nodes, path_edges, blocked_reasons = run_astar(ignore_blocks=False)

        if path_nodes is None:
            # Completely cut off! Find what blocked the ideal path
            ideal_nodes, ideal_edges, _ = run_astar(ignore_blocks=True)
            cut_reasons = []
            if ideal_edges:
                for ed in ideal_edges:
                    blk, reason = self._is_edge_blocked(ed, weather_state)
                    if blk and reason not in cut_reasons:
                        cut_reasons.append(reason)
            return {
                "routed": False,
                "cut_off": True,
                "distance_km": round(direct_km, 2),
                "waypoints": [],
                "roads": [],
                "bridges_crossed": [],
                "detour_reason": " | ".join(cut_reasons) if cut_reasons else "Tuyến đường bộ bị chia cắt hoàn toàn!",
            }

        waypoints = [[round(start_lat, 5), round(start_lng, 5)]]
        for nid in path_nodes:
            n = self.nodes[nid]
            waypoints.append([round(n["lat"], 5), round(n["lng"], 5)])
        waypoints.append([round(end_lat, 5), round(end_lng, 5)])

        total_km = d_start + sum(ed["dist_km"] for ed in path_edges) + d_end
        roads = []
        bridges_crossed = []
        for ed in path_edges:
            if ed["road"] not in roads:
                roads.append(ed["road"])
            if ed["bridge_id"] and ed["bridge_id"] in self.bridges:
                bname = self.bridges[ed["bridge_id"]]["name"]
                if bname not in bridges_crossed:
                    bridges_crossed.append(bname)

        return {
            "routed": True,
            "cut_off": False,
            "distance_km": round(total_km, 2),
            "waypoints": waypoints,
            "roads": roads,
            "bridges_crossed": bridges_crossed,
            "detour_reason": f"Đã chuyển hướng tránh: {blocked_reasons[0]}" if blocked_reasons else "",
        }

    def to_geojson(self, weather_state: str = "CLEAR") -> Dict:
        with self._lock:
            return self._to_geojson(weather_state)

    def _to_geojson(self, weather_state: str) -> Dict:
        features = []
        for ed in self.edges:
            nu = self.nodes[ed["u"]]
            nv = self.nodes[ed["v"]]
            blk, reason = self._is_edge_blocked(ed, weather_state)
            features.append(
                {
                    "type": "Feature",
                    "properties": {
                        "id": ed["id"],
                        "road": ed["road"],
                        "cls": ed["cls"],
                        "blocked": blk,
                        "reason": reason,
                        "bridge_id": ed["bridge_id"] or "",
                    },
                    "geometry": {
                        "type": "LineString",
                        "coordinates": [[nu["lng"], nu["lat"]], [nv["lng"], nv["lat"]]],
                    },
                }
            )
        return {"type": "FeatureCollection", "features": features}
