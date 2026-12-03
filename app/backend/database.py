"""
Persistent SQLite Database Backend for STRATCOM C2 Studio.
Handles 28,000+ (or 50,000+) soldier personnel records, multi-day 1:1 campaign saves,
battle event history, and bridge integrity state without browser storage limits.
"""
import json
import logging
import random
import sqlite3
import threading
import time
from datetime import datetime
from pathlib import Path
from typing import Dict, List, Optional, Tuple


HO = ["Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Huỳnh", "Phan", "Vũ", "Võ", "Đặng", "Bùi", "Đỗ", "Hồ", "Ngô", "Dương", "Lý"]
DEM_NAM = ["Văn", "Hữu", "Đức", "Minh", "Quốc", "Anh", "Tuấn", "Hoàng", "Thanh", "Xuân", "Công", "Trọng", "Nhật", "Gia"]
DEM_NU = ["Thị", "Ngọc", "Thanh", "Thu", "Phương", "Minh", "Hoài", "Bảo", "Khánh", "Hồng"]
TEN_NAM = ["Hùng", "Dũng", "Nam", "Quân", "Hải", "Sơn", "Tuấn", "Kiên", "Long", "Thành", "Đạt", "Phúc", "Tâm", "Thắng", "Cường", "Việt", "Khoa", "Bình", "Trí", "Lâm", "Khánh", "Huy", "Trung", "Toàn"]
TEN_NU = ["Lan", "Hoa", "Mai", "Linh", "Hương", "Trang", "Thảo", "Ngân", "Vy", "Hà", "Anh", "Phương", "Yến", "Nhi", "Quỳnh", "Châu"]
PROVINCES = [
    "Hà Nội", "Hải Phòng", "Nghệ An", "Thanh Hóa", "Quảng Bình", "Quảng Trị",
    "Thừa Thiên Huế", "Đà Nẵng", "Quảng Nam", "Quảng Ngãi", "Bình Định",
    "Khánh Hòa", "Đắk Lắk", "TP.HCM", "Đồng Nai", "Cần Thơ", "Bắc Giang", "Thái Nguyên"
]
EMOTIONS = ["Vững vàng", "Quyết tâm cao", "Bình tĩnh", "Cảnh giác", "Hăng hái", "Tập trung"]
JOIN_REASONS = [
    "Nghĩa vụ quân sự đợt 1/2025",
    "Tình nguyện phục vụ lâu dài",
    "Tốt nghiệp Trường Sĩ quan Lục quân",
    "Tốt nghiệp Học viện PK-KQ",
    "Tốt nghiệp Học viện Hải quân",
    "Động viên lực lượng Dự bị động viên",
]
DIARIES = [
    "Trực chiến tuyến phòng thủ đêm, kiểm tra vũ khí và đạn dược đầy đủ.",
    "Vừa gọi điện báo bình an về gia đình. Toàn đơn vị giữ vững kỷ luật.",
    "Hoàn thành diễn tập hiệp đồng theo phương án BCH Sư đoàn 305.",
    "Bảo dưỡng khí tài, nạp đủ cơ số đạn sẵn sàng nhận lệnh cơ động.",
    "Thời tiết chuyển biến phức tạp, tổ đài tăng cường trực canh 24/24.",
]

DEFAULT_ROSTER_UNITS = [
    ("u-hq305", "BCH Sư đoàn Bộ binh 305 (HQ)", "Bộ binh", "Xe chỉ huy bọc thép BTR-60PU"),
    ("u-bb1",   "Tiểu đoàn Bộ binh 1 (Trung đoàn 1)", "Bộ binh", "Xe thiết giáp BMP-1 / AK-74M"),
    ("u-arm1",  "Tiểu đoàn Tăng Thiết giáp T-90S", "Kíp xe tăng/TG", "Xe tăng chiến đấu chủ lực T-90S"),
    ("u-art1",  "Tiểu đoàn Pháo 152mm (Lữ đoàn 368)", "Pháo - Phòng không", "Lựu pháo 152mm D-20 / Xe kéo Kamaz"),
    ("u-sam1",  "Tiểu đoàn Tên lửa Phòng không S-300PMU1", "Pháo - Phòng không", "Tổ hợp Tên lửa S-300PMU1"),
    ("u-air1",  "Biên đội Tiêm kích Su-30MK2 (Trung đoàn 929)", "Phi công", "Tiêm kích đa năng Su-30MK2"),
    ("u-ffg1",  "Biên đội Khinh hạm Gepard 3.9 (HQ-011)", "Thủy thủ", "Tàu hộ vệ tên lửa 011 Đinh Tiên Hoàng"),
    ("u-ssk1",  "Tàu ngầm Kilo 636 (HQ-182 Hồ Chí Minh)", "Thủy thủ", "Tàu ngầm Diesel-Điện Kilo 636"),
    ("u-log1",  "Đại đội Vận tải Hậu cần Cơ động (LOG-01)", "Quân y & Hậu cần", "Xe tải quân sự Kamaz 6x6 / Xe cứu thương"),
    ("u-dq1",   "Đại đội Dân quân Tự vệ Đà Nẵng", "Dân quân Tự vệ", "Tổ hỏa lực vác vai & tuần tra cơ động"),
]


log = logging.getLogger("stratcom.db")

MAX_BATTLE_LOGS = 5000  # keep only the most recent N battle log rows

SOLDIER_INSERT_SQL = """
    INSERT INTO soldiers (
        stt, unit_id, unit_name, role, rank, full_name, gender, birth_year,
        hometown, residence, family_status, vehicle, join_reason,
        status, emotion, morale, diary, fav, med_report_json
    ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
"""


def _now_str() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def _random_name(rng: random.Random, is_female: bool) -> str:
    ho = HO[rng.randrange(len(HO))]
    dem = DEM_NU[rng.randrange(len(DEM_NU))] if is_female else DEM_NAM[rng.randrange(len(DEM_NAM))]
    ten = TEN_NU[rng.randrange(len(TEN_NU))] if is_female else TEN_NAM[rng.randrange(len(TEN_NAM))]
    return f"{ho} {dem} {ten}"


class StratcomDatabase:
    def __init__(self, db_path: Path):
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.RLock()
        self.conn = sqlite3.connect(str(self.db_path), check_same_thread=False)
        self.conn.row_factory = sqlite3.Row
        with self._lock:
            self.conn.execute("PRAGMA journal_mode=WAL;")
            self.conn.execute("PRAGMA synchronous=NORMAL;")
            self.conn.execute("PRAGMA temp_store=MEMORY;")
            self._init_schema()

    def _init_schema(self) -> None:
        cur = self.conn.cursor()
        cur.executescript(
            """
            CREATE TABLE IF NOT EXISTS soldiers (
                stt INTEGER PRIMARY KEY,
                unit_id TEXT NOT NULL,
                unit_name TEXT NOT NULL,
                role TEXT NOT NULL,
                rank TEXT NOT NULL,
                full_name TEXT NOT NULL,
                gender TEXT NOT NULL,
                birth_year INTEGER NOT NULL,
                hometown TEXT NOT NULL,
                residence TEXT NOT NULL,
                family_status TEXT NOT NULL,
                vehicle TEXT NOT NULL,
                join_reason TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'Sẵn sàng',
                emotion TEXT NOT NULL,
                morale INTEGER NOT NULL DEFAULT 88,
                diary TEXT NOT NULL,
                fav INTEGER NOT NULL DEFAULT 0,
                med_report_json TEXT
            );
            CREATE INDEX IF NOT EXISTS idx_soldiers_unit ON soldiers(unit_id);
            CREATE INDEX IF NOT EXISTS idx_soldiers_unit_name ON soldiers(unit_name);
            CREATE INDEX IF NOT EXISTS idx_soldiers_role ON soldiers(role);
            CREATE INDEX IF NOT EXISTS idx_soldiers_status ON soldiers(status);
            DROP INDEX IF EXISTS idx_soldiers_fav;
            CREATE INDEX IF NOT EXISTS idx_soldiers_unit_status ON soldiers(unit_id, status);

            CREATE TABLE IF NOT EXISTS save_slots (
                slot_id INTEGER PRIMARY KEY,
                title TEXT NOT NULL,
                scenario_name TEXT NOT NULL,
                sim_time TEXT NOT NULL,
                saved_at TEXT NOT NULL,
                payload_json TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS battle_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                sim_time TEXT NOT NULL,
                category TEXT NOT NULL DEFAULT 'C2',
                message TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS bridges (
                bridge_id TEXT PRIMARY KEY,
                status TEXT NOT NULL DEFAULT 'INTACT',
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS promotions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                soldier_stt INTEGER NOT NULL,
                full_name TEXT NOT NULL,
                unit_name TEXT NOT NULL,
                old_rank TEXT NOT NULL,
                new_rank TEXT NOT NULL,
                true_origin TEXT NOT NULL,
                decision TEXT NOT NULL,
                sim_time TEXT NOT NULL,
                note TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
            """
        )
        # Migrate legacy unit IDs so warship/sub/tank casualties always map to the exact unit
        for old_id, new_id in (("u-sea1", "u-ffg1"), ("u-sub1", "u-ssk1"), ("u-tank1", "u-arm1")):
            cur.execute("UPDATE soldiers SET unit_id = ? WHERE unit_id = ?", (new_id, old_id))
        # Add veteran_xp column for existing databases if missing
        cols = {r[1] for r in cur.execute("PRAGMA table_info(soldiers)").fetchall()}
        if "veteran_xp" not in cols:
            cur.execute("ALTER TABLE soldiers ADD COLUMN veteran_xp INTEGER NOT NULL DEFAULT 0")
        self.conn.commit()

    # ==================== SOLDIERS (28,000+ PERSISTENT SQLITE ROSTER) ====================
    def get_soldier_count(self) -> int:
        with self._lock:
            row = self.conn.execute("SELECT COUNT(*) AS c FROM soldiers").fetchone()
            return int(row["c"]) if row else 0

    def ensure_soldiers_initialized(self, default_count: int = 28000) -> int:
        cnt = self.get_soldier_count()
        if cnt == 0:
            return self.generate_soldiers(default_count)
        return cnt

    def generate_soldiers(
        self,
        total_count: int,
        custom_units: Optional[List[Tuple]] = None,
        seed: Optional[int] = None,
        reset_promotions: bool = False,
    ) -> int:
        units = custom_units or DEFAULT_ROSTER_UNITS
        total_count = max(100, min(100000, int(total_count)))
        actual_seed = int(seed) if seed is not None else random.SystemRandom().randrange(1, 2_147_483_647)
        rng = random.Random(actual_seed)

        rows = []
        for i in range(1, total_count + 1):
            uid, uname, role, veh = units[i % len(units)]
            is_female = (role == "Quân y & Hậu cần" and rng.random() < 0.38) or (rng.random() < 0.06)
            gender = "Nữ" if is_female else "Nam"
            full_name = _random_name(rng, is_female)
            birth_year = rng.randint(1986, 2006)
            hometown = PROVINCES[rng.randrange(len(PROVINCES))]
            residence = f"Khu vực đóng quân — {hometown}"
            married = birth_year <= 1998 and rng.random() < 0.65
            family_status = f"Đã kết hôn ({rng.randint(1, 2)} con)" if married else "Độc thân"
            rank = (
                "Thiếu tá" if i % 40 == 0
                else ("Đại úy" if i % 18 == 0
                else ("Thượng úy" if i % 9 == 0
                else ("Trung sĩ" if i % 3 == 0 else "Binh nhất")))
            )
            morale = rng.randint(76, 99)
            emotion = EMOTIONS[rng.randrange(len(EMOTIONS))]
            join_reason = JOIN_REASONS[rng.randrange(len(JOIN_REASONS))]
            diary = DIARIES[rng.randrange(len(DIARIES))]
            rows.append(
                (
                    i, uid, uname, role, rank, full_name, gender, birth_year,
                    hometown, residence, family_status, veh, join_reason,
                    "Sẵn sàng", emotion, morale, diary, 0, None,
                )
            )

        with self._lock:
            self.conn.execute("DELETE FROM soldiers")
            if reset_promotions:
                self.conn.execute("DELETE FROM promotions")
            self.conn.executemany(SOLDIER_INSERT_SQL, rows)
            self.conn.commit()
        return total_count

    def query_soldiers(
        self,
        offset: int = 0,
        limit: int = 60,
        unit_name: str = "ALL",
        role: str = "ALL",
        status: str = "ALL",
        fav_only: bool = False,
        search: str = "",
    ) -> Dict:
        where = []
        params: List = []
        if fav_only:
            where.append("fav = 1")
        if unit_name and unit_name != "ALL":
            where.append("unit_name = ?")
            params.append(unit_name)
        if role and role != "ALL":
            where.append("role = ?")
            params.append(role)
        if status == "CASUALTY":
            where.append("status != 'Sẵn sàng'")
        elif status and status != "ALL":
            where.append("status = ?")
            params.append(status)
        if search:
            like = f"%{search}%"
            where.append("(full_name LIKE ? OR hometown LIKE ? OR vehicle LIKE ? OR unit_name LIKE ?)")
            params.extend([like, like, like, like])

        where_sql = (" WHERE " + " AND ".join(where)) if where else ""
        limit = max(1, min(300, int(limit)))
        offset = max(0, int(offset))

        with self._lock:
            total = self.conn.execute("SELECT COUNT(*) AS c FROM soldiers").fetchone()["c"]
            filtered = self.conn.execute(f"SELECT COUNT(*) AS c FROM soldiers{where_sql}", params).fetchone()["c"]
            rows = self.conn.execute(
                f"SELECT * FROM soldiers{where_sql} ORDER BY stt ASC LIMIT ? OFFSET ?",
                params + [limit, offset],
            ).fetchall()

        items = [self._row_to_soldier(r) for r in rows]
        return {
            "total": int(total),
            "filtered": int(filtered),
            "offset": offset,
            "limit": limit,
            "items": items,
        }

    def get_soldier(self, stt: int) -> Optional[Dict]:
        with self._lock:
            r = self.conn.execute("SELECT * FROM soldiers WHERE stt = ?", (int(stt),)).fetchone()
            return self._row_to_soldier(r) if r else None

    def toggle_soldier_fav(self, stt: int) -> Optional[Dict]:
        with self._lock:
            self.conn.execute("UPDATE soldiers SET fav = CASE WHEN fav = 1 THEN 0 ELSE 1 END WHERE stt = ?", (int(stt),))
            self.conn.commit()
            return self.get_soldier(stt)

    def get_soldier_units(self) -> List[str]:
        with self._lock:
            rows = self.conn.execute("SELECT DISTINCT unit_name FROM soldiers ORDER BY unit_name ASC").fetchall()
            return [r["unit_name"] for r in rows]

    def get_soldier_summary(self) -> List[Dict]:
        with self._lock:
            rows = self.conn.execute(
                """
                SELECT
                    unit_name,
                    COUNT(*) AS total,
                    SUM(CASE WHEN gender = 'Nam' THEN 1 ELSE 0 END) AS male,
                    SUM(CASE WHEN gender != 'Nam' THEN 1 ELSE 0 END) AS female,
                    SUM(CASE WHEN family_status LIKE 'Đã kết hôn%' THEN 1 ELSE 0 END) AS married,
                    SUM(CASE WHEN family_status NOT LIKE 'Đã kết hôn%' THEN 1 ELSE 0 END) AS single,
                    SUM(CASE WHEN status != 'Sẵn sàng' THEN 1 ELSE 0 END) AS cas,
                    ROUND(AVG(morale)) AS avg_morale
                FROM soldiers
                GROUP BY unit_name
                ORDER BY unit_name ASC
                """
            ).fetchall()
        return [dict(r) for r in rows]

    def record_casualties(
        self,
        unit_id: str,
        unit_name: str,
        count: int,
        sim_time: str,
        coords: str,
        agent: str,
        biohazard: bool = False,
        destroyed: bool = False,
        domain: str = "land",
        attacker_dist_km: float = 50.0,
        sub_deep: bool = False,
    ) -> Dict:
        """
        Persistently records realistic battle outcomes in SQLite:
        KIA (Hy sinh), WIA (Thương nặng / Thương nhẹ), Dispersed (Tan rã — rút về tuyến sau),
        and POW (Tù binh), with survival ratios driven by real battle context (domain, distance, depth).
        Surviving dispersed & wounded soldiers earn combat experience (veteran_xp) and can be regrouped!
        """
        count = max(1, min(120, int(count)))
        with self._lock:
            rows = self.conn.execute(
                "SELECT stt FROM soldiers WHERE unit_id = ? AND status = 'Sẵn sàng' ORDER BY RANDOM() LIMIT ?",
                (unit_id, count),
            ).fetchall()
            if len(rows) < count:
                rem = count - len(rows)
                extra = self.conn.execute(
                    "SELECT stt FROM soldiers WHERE status = 'Sẵn sàng' ORDER BY RANDOM() LIMIT ?",
                    (rem,),
                ).fetchall()
                rows = list(rows) + list(extra)

            # Determine realistic outcome thresholds based on battle reality
            if biohazard:
                p_kia, p_heavy, p_light, p_disp = 0.35, 0.30, 0.12, 0.23
            elif destroyed:
                if domain == "sub" and sub_deep:
                    p_kia, p_heavy, p_light, p_disp = 0.78, 0.08, 0.04, 0.06  # 4% POW
                elif domain == "sea" or domain == "sub":
                    p_pow = 0.14 if attacker_dist_km < 35 else 0.06
                    p_kia, p_heavy, p_light = 0.26, 0.18, 0.16
                    p_disp = max(0.05, 1.0 - (p_kia + p_heavy + p_light + p_pow))
                elif domain == "air":
                    p_kia, p_heavy, p_light, p_disp = 0.35, 0.15, 0.10, 0.25  # 15% POW
                else:
                    if attacker_dist_km < 18:
                        p_kia, p_heavy, p_light, p_disp = 0.22, 0.18, 0.14, 0.26  # 20% POW
                    else:
                        p_kia, p_heavy, p_light, p_disp = 0.18, 0.18, 0.16, 0.44  # 4% POW
            else:
                p_kia, p_heavy, p_light, p_disp = 0.22, 0.30, 0.38, 0.10

            kia = heavy = light = dispersed = pow_cnt = infected = 0
            updates = []
            for r in rows:
                p = random.random()
                xp_gain = 0
                if p < p_kia:
                    sev = "Hy sinh"
                    kia += 1
                    if biohazard:
                        infected += 1
                        diag = "Biến đổi sinh học cấp tính do tác nhân Z-Virus."
                        concl = "Mất kiểm soát sinh học — Đã vô hiệu hóa theo quy trình BIO-4."
                    else:
                        diag = "Chấn thương chí mạng trong giao tranh ác liệt."
                        concl = "Hy sinh anh dũng tại vị trí chiến đấu — Đã lập hồ sơ liệt sĩ."
                elif p < p_kia + p_heavy:
                    sev = "Thương nặng"
                    heavy += 1
                    xp_gain = random.randint(25, 45)
                    if biohazard:
                        infected += 1
                        diag = "Phơi nhiễm Z-Virus giai đoạn đầu, đang điều trị huyết thanh."
                        concl = "Cách ly khẩn cấp tại tuyến Quân y, có thể tái biên chế sau hồi phục."
                    else:
                        diag = "Chấn thương nặng do mảnh đạn / sóng xung kích khi đơn vị bị đánh trúng."
                        concl = "Cấp cứu tại Bệnh viện Quân y tuyến sau — có thể gom về đơn vị mới sau hồi phục."
                elif p < p_kia + p_heavy + p_light:
                    sev = "Thương nhẹ"
                    light += 1
                    xp_gain = random.randint(30, 50)
                    diag = "Vết thương phần mềm do mảnh văng / nhảy dù / thoát hiểm."
                    concl = "Băng bó tại trạm Quân y — sẵn sàng gom tái biên chế với kinh nghiệm thực chiến cao."
                elif p < p_kia + p_heavy + p_light + p_disp:
                    sev = "Tan rã"
                    dispersed += 1
                    xp_gain = random.randint(40, 65)
                    diag = "Sống sót sau khi đơn vị mất sức chiến đấu, chủ động phá vây / được cứu hộ về tuyến sau."
                    concl = "Đang tập kết tại hậu cứ — Sẵn sàng gom vào đơn vị mới (Cựu binh dày dạn kinh nghiệm)."
                else:
                    sev = "Tù binh (POW)"
                    pow_cnt += 1
                    xp_gain = random.randint(15, 30)
                    diag = "Bị lực lượng đối phương cô lập và bắt giữ khi đơn vị bị đánh tan."
                    concl = "Đang bị giam giữ (POW) — Chờ chiến dịch giải cứu hoặc trao trả tù binh."

                med = {
                    "time": sim_time,
                    "coords": coords,
                    "agent": agent,
                    "diagnosis": diag,
                    "conclusion": concl,
                }
                updates.append((sev, json.dumps(med, ensure_ascii=False), xp_gain, r["stt"]))

            self.conn.executemany(
                "UPDATE soldiers SET status = ?, med_report_json = ?, veteran_xp = MIN(100, veteran_xp + ?) WHERE stt = ?",
                updates,
            )
            self.conn.commit()
        total = kia + heavy + light + dispersed + pow_cnt
        surv_pct = round(((total - kia) / max(1, total)) * 100.0, 1)
        return {
            "kia": kia,
            "heavy": heavy,
            "light": light,
            "dispersed": dispersed,
            "pow": pow_cnt,
            "infected": infected,
            "total": total,
            "survival_pct": surv_pct,
        }

    def get_regroup_pool(self) -> Dict:
        with self._lock:
            row = self.conn.execute(
                """
                SELECT
                    COUNT(*) AS available,
                    SUM(CASE WHEN status = 'Tan rã' THEN 1 ELSE 0 END) AS dispersed,
                    SUM(CASE WHEN status IN ('Thương nhẹ', 'Thương nặng') THEN 1 ELSE 0 END) AS wounded,
                    ROUND(AVG(veteran_xp)) AS avg_xp
                FROM soldiers
                WHERE status IN ('Tan rã', 'Thương nhẹ', 'Thương nặng')
                """
            ).fetchone()
        return {
            "available": int(row["available"] or 0),
            "dispersed": int(row["dispersed"] or 0),
            "wounded": int(row["wounded"] or 0),
            "avg_xp": int(row["avg_xp"] or 0),
        }

    def regroup_veterans(self, target_unit_id: str, target_unit_name: str, count: int = 30, sim_time: str = "") -> Dict:
        """
        Regroups surviving Dispersed & recovered Wounded veterans into a target unit in SQLite.
        They retain & boost their combat experience (veteran_xp) and morale!
        """
        count = max(1, min(300, int(count)))
        with self._lock:
            rows = self.conn.execute(
                """
                SELECT stt, status, veteran_xp FROM soldiers
                WHERE status IN ('Tan rã', 'Thương nhẹ', 'Thương nặng')
                ORDER BY CASE WHEN status = 'Tan rã' THEN 0 WHEN status = 'Thương nhẹ' THEN 1 ELSE 2 END, veteran_xp DESC
                LIMIT ?
                """,
                (count,),
            ).fetchall()
            if not rows:
                return {"ok": False, "regrouped": 0, "avg_xp": 0, "message": "Không có binh sĩ Tan rã / Thương binh hồi phục nào để gom!"}

            updates = []
            xp_sum = 0
            for r in rows:
                new_xp = min(100, int(r["veteran_xp"] or 30) + 10)
                xp_sum += new_xp
                diary = f"[{sim_time}] Cựu binh ({r['status']}) tái biên chế vào {target_unit_name} (Kinh nghiệm thực chiến XP {new_xp}/100)."
                updates.append((target_unit_id, target_unit_name, new_xp, diary, r["stt"]))

            self.conn.executemany(
                """
                UPDATE soldiers
                SET status = 'Sẵn sàng',
                    unit_id = ?,
                    unit_name = ?,
                    veteran_xp = ?,
                    morale = MIN(100, morale + 6),
                    emotion = 'Cựu binh dày dạn trận mạc',
                    diary = ?
                WHERE stt = ?
                """,
                updates,
            )
            self.conn.commit()
        return {
            "ok": True,
            "regrouped": len(rows),
            "avg_xp": round(xp_sum / len(rows)),
            "target_unit_id": target_unit_id,
            "target_unit_name": target_unit_name,
        }

    def reset_all_casualties(self) -> None:
        with self._lock:
            self.conn.execute("UPDATE soldiers SET status = 'Sẵn sàng', med_report_json = NULL")
            self.conn.commit()

    def reinforce_unit_soldiers(
        self,
        unit_id: str,
        unit_name: str,
        role: str = "Bộ binh",
        vehicle: str = "Khí tài biên chế bổ sung",
        count: int = 25,
        source_region: str = "Dự bị động viên",
    ) -> Dict:
        """
        Reinforcement Draft: drafts fresh replacement recruits into SQLite `soldiers`
        to compensate for KIA / Heavy casualties in a frontline unit.
        """
        count = max(1, min(500, int(count)))
        rng = random.Random(random.SystemRandom().randrange(1, 2_147_483_647))
        with self._lock:
            max_row = self.conn.execute("SELECT COALESCE(MAX(stt), 0) AS m FROM soldiers").fetchone()
            start_stt = int(max_row["m"]) + 1
            cas_row = self.conn.execute(
                "SELECT COUNT(*) AS c FROM soldiers WHERE unit_id = ? AND status IN ('Hy sinh', 'Thương nặng')",
                (unit_id,),
            ).fetchone()
            prev_cas = int(cas_row["c"]) if cas_row else 0

            rows = []
            for i in range(count):
                stt = start_stt + i
                is_female = (role == "Quân y & Hậu cần" and rng.random() < 0.35) or (rng.random() < 0.05)
                gender = "Nữ" if is_female else "Nam"
                full_name = _random_name(rng, is_female)
                birth_year = rng.randint(1996, 2006)
                hometown = source_region if source_region in PROVINCES else PROVINCES[rng.randrange(len(PROVINCES))]
                residence = f"Tăng viện từ {source_region}"
                family_status = "Độc thân" if birth_year >= 2001 else "Đã kết hôn (1 con)"
                rank = "Binh nhất" if i % 4 != 0 else "Hạ sĩ"
                morale = rng.randint(84, 98)
                emotion = "Hăng hái bổ sung tiền tuyến"
                join_reason = f"Bổ sung quân số tuyến sau ({source_region})"
                diary = f"Vừa hành quân tăng viện bổ sung quân số cho {unit_name}, sẵn sàng nhận nhiệm vụ chiến đấu."
                rows.append(
                    (
                        stt, unit_id, unit_name, role, rank, full_name, gender, birth_year,
                        hometown, residence, family_status, vehicle, join_reason,
                        "Sẵn sàng", emotion, morale, diary, 0, None,
                    )
                )

            self.conn.executemany(SOLDIER_INSERT_SQL, rows)
            self.conn.commit()
            total_now = self.conn.execute("SELECT COUNT(*) AS c FROM soldiers").fetchone()["c"]
        return {
            "ok": True,
            "unit_id": unit_id,
            "unit_name": unit_name,
            "added": count,
            "previous_heavy_casualties": prev_cas,
            "total_soldiers": int(total_now),
        }

    def _row_to_soldier(self, r: sqlite3.Row) -> Dict:
        d = dict(r)
        med_raw = d.pop("med_report_json", None)
        d["medReport"] = json.loads(med_raw) if med_raw else None
        d["fav"] = bool(d["fav"])
        # Match camelCase frontend keys cleanly
        return {
            "stt": d["stt"],
            "unitId": d["unit_id"],
            "unitName": d["unit_name"],
            "role": d["role"],
            "rank": d["rank"],
            "fullName": d["full_name"],
            "gender": d["gender"],
            "birthYear": d["birth_year"],
            "hometown": d["hometown"],
            "residence": d["residence"],
            "familyStatus": d["family_status"],
            "vehicle": d["vehicle"],
            "joinReason": d["join_reason"],
            "status": d["status"],
            "emotion": d["emotion"],
            "morale": d["morale"],
            "diary": d["diary"],
            "fav": d["fav"],
            "veteranXp": int(d.get("veteran_xp") or 0),
            "medReport": d["medReport"],
        }

    # ==================== SAVE SLOTS (MULTI-DAY 1:1 CAMPAIGN PERSISTENCE) ====================
    def list_save_slots(self) -> List[Dict]:
        with self._lock:
            rows = self.conn.execute(
                """
                SELECT slot_id, title, scenario_name, sim_time, saved_at, LENGTH(payload_json) AS size_bytes,
                       json_extract(payload_json, '$.format.app') AS app_version,
                       COALESCE(json_extract(payload_json, '$.format.schema'), 1) AS save_schema
                FROM save_slots ORDER BY slot_id ASC
                """
            ).fetchall()
        return [dict(r) for r in rows]

    def save_campaign_slot(self, slot_id: int, title: str, scenario_name: str, sim_time: str, payload: Dict) -> Dict:
        now = _now_str()
        raw = json.dumps(payload, ensure_ascii=False)
        with self._lock:
            self.conn.execute(
                """
                INSERT INTO save_slots (slot_id, title, scenario_name, sim_time, saved_at, payload_json)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(slot_id) DO UPDATE SET
                    title=excluded.title,
                    scenario_name=excluded.scenario_name,
                    sim_time=excluded.sim_time,
                    saved_at=excluded.saved_at,
                    payload_json=excluded.payload_json
                """,
                (int(slot_id), title, scenario_name, sim_time, now, raw),
            )
            self.conn.commit()
        return {"slot_id": int(slot_id), "saved_at": now, "size_bytes": len(raw.encode("utf-8"))}

    def load_campaign_slot(self, slot_id: int) -> Optional[Dict]:
        with self._lock:
            row = self.conn.execute("SELECT payload_json FROM save_slots WHERE slot_id = ?", (int(slot_id),)).fetchone()
            return json.loads(row["payload_json"]) if row else None

    # ==================== PERSISTENT BATTLE LOGS ====================
    def append_battle_log(self, sim_time: str, message: str, category: str = "C2") -> int:
        now = _now_str()
        with self._lock:
            cur = self.conn.execute(
                "INSERT INTO battle_logs (sim_time, category, message, created_at) VALUES (?, ?, ?, ?)",
                (sim_time, category, message, now),
            )
            self.conn.commit()
            return int(cur.lastrowid)

    def append_battle_logs(self, entries: List[Dict]) -> int:
        """Inserts many log rows in one transaction and prunes old rows beyond MAX_BATTLE_LOGS."""
        now = _now_str()
        rows = [
            (str(e.get("sim_time", "")), str(e.get("category", "C2")), str(e.get("message", "")), now)
            for e in entries[:1000]
            if isinstance(e, dict) and e.get("message")
        ]
        if not rows:
            return 0
        with self._lock:
            self.conn.executemany(
                "INSERT INTO battle_logs (sim_time, category, message, created_at) VALUES (?, ?, ?, ?)",
                rows,
            )
            self.conn.execute(
                "DELETE FROM battle_logs WHERE id <= (SELECT MAX(id) FROM battle_logs) - ?",
                (MAX_BATTLE_LOGS,),
            )
            self.conn.commit()
        return len(rows)

    def get_battle_logs(self, limit: int = 120) -> List[Dict]:
        with self._lock:
            rows = self.conn.execute(
                "SELECT id, sim_time, category, message, created_at FROM battle_logs ORDER BY id DESC LIMIT ?",
                (max(1, min(1000, int(limit))),),
            ).fetchall()
        return [dict(r) for r in rows]

    # ==================== BRIDGES STATE ====================
    def get_bridge_states(self) -> Dict[str, str]:
        with self._lock:
            rows = self.conn.execute("SELECT bridge_id, status FROM bridges").fetchall()
        return {r["bridge_id"]: r["status"] for r in rows}

    def set_bridge_state(self, bridge_id: str, status: str) -> None:
        now = _now_str()
        with self._lock:
            self.conn.execute(
                """
                INSERT INTO bridges (bridge_id, status, updated_at) VALUES (?, ?, ?)
                ON CONFLICT(bridge_id) DO UPDATE SET status=excluded.status, updated_at=excluded.updated_at
                """,
                (bridge_id, status, now),
            )
            self.conn.commit()

    # ==================== PROMOTIONS (THĂNG QUÂN HÀM & THẨM ĐỊNH THỰC LỰC) ====================
    RANK_LADDER = [
        "Binh nhì", "Binh nhất", "Hạ sĩ", "Trung sĩ", "Thượng sĩ",
        "Thiếu úy", "Trung úy", "Thượng úy", "Đại úy",
        "Thiếu tá", "Trung tá", "Thượng tá", "Đại tá",
    ]

    def _next_rank(self, cur_rank: str) -> str:
        for i, r in enumerate(self.RANK_LADDER):
            if cur_rank.startswith(r):
                return self.RANK_LADDER[min(len(self.RANK_LADDER) - 1, i + 1)]
        return "Thượng úy"

    def nominate_promotions(
        self,
        count: int = 3,
        hq_integrity: int = 75,
        enemy_kia: int = 0,
        active_unit_ids: Optional[List[str]] = None,
    ) -> List[Dict]:
        """
        Generates realistic promotion nominations from real SQLite soldiers.
        Probability of MERIT vs NEPOTISM vs BRIBERY depends directly on HQ Commander's integrity!
        """
        count = max(1, min(6, int(count)))
        with self._lock:
            rows = []
            if active_unit_ids:
                placeholders = ",".join("?" for _ in active_unit_ids)
                rows = self.conn.execute(
                    f"SELECT * FROM soldiers WHERE status = 'Sẵn sàng' AND unit_id IN ({placeholders}) ORDER BY RANDOM() LIMIT ?",
                    list(active_unit_ids) + [count * 2],
                ).fetchall()
            if len(rows) < count:
                extra = self.conn.execute(
                    "SELECT * FROM soldiers WHERE status = 'Sẵn sàng' ORDER BY RANDOM() LIMIT ?",
                    (count * 2,),
                ).fetchall()
                rows = list(rows) + list(extra)

        picked = []
        seen = set()
        for r in rows:
            if r["stt"] in seen:
                continue
            seen.add(r["stt"])
            picked.append(self._row_to_soldier(r))
            if len(picked) >= count:
                break

        # Higher HQ integrity -> higher chance of genuine MERIT; lower integrity -> more NEPOTISM / BRIBERY
        merit_prob = max(0.28, min(0.85, hq_integrity / 115.0))
        nepo_prob = (1.0 - merit_prob) * 0.55

        merit_reasons = [
            "Trực tiếp chỉ huy tổ hỏa lực bám trụ chốt tiền phương, bắn cháy mục tiêu địch dưới hỏa lực mạnh.",
            "Sáng kiến điều chỉnh tọa độ bắn & cơ động tránh pháo kích giúp bảo toàn 100% quân số phân đội.",
            "Dũng cảm cứu kéo thương binh dưới làn đạn và duy trì liên lạc thông suốt với Sở chỉ huy.",
            "Hoàn thành xuất sắc nhiệm vụ trinh sát thực địa, cung cấp tọa độ chính xác giúp tiêu diệt địch.",
        ]
        nepo_reasons = [
            "Có tinh thần tích cực trong công tác hậu phương, được cán bộ Phòng Tham mưu đánh giá có triển vọng.",
            "Hoàn thành tốt nhiệm vụ trực ban văn phòng Sở chỉ huy, chấp hành nghiêm nội quy doanh trại.",
            "Đóng góp tích cực trong công tác đối ngoại đơn vị và tham mưu báo cáo tổng hợp chiến dịch.",
        ]
        bribe_reasons = [
            "Tích cực vận động nguồn tài trợ vật tư hậu cần ngoài ngân sách cho đơn vị tuyến sau.",
            "Có thành tích xuất sắc theo báo cáo tự khai của tiểu ban thi đua — đề nghị xét đặc cách vượt cấp.",
            "Đề xuất thăng quân hàm trước niên hạn theo công văn giới thiệu khẩn từ khối hậu cần.",
        ]

        proposals = []
        for idx, s in enumerate(picked):
            p = random.random()
            if p < merit_prob:
                origin = "MERIT"
                official_reason = random.choice(merit_reasons)
                combat_score = random.randint(82, 98)
                field_hours = random.randint(48, 160)
                clue = f"Hồ sơ tác chiến ghi nhận {random.randint(2, 6)} lần tham gia giao tranh trực tiếp, đồng đội đánh giá tín nhiệm cao."
                intel_report = "XÁC MINH THỰC LỰC: Chiến công hoàn toàn có thật, có xác nhận của đồng đội cùng chốt và nhật ký radar. Xứng đáng thăng cấp!"
                bribe_offer_b = 0
            elif p < merit_prob + nepo_prob:
                origin = "NEPOTISM"
                official_reason = random.choice(nepo_reasons)
                combat_score = random.randint(32, 56)
                field_hours = random.randint(2, 14)
                clue = "Thời gian ở tuyến đầu rất ít; hồ sơ nhập ngũ có ghi chú người thân công tác tại cơ quan cấp trên."
                intel_report = "CẢNH BÁO QUEN BIẾT (NÂNG ĐỠ): Là cháu/người quen của cán bộ hậu phương, gần như không tham gia chiến đấu thực tế. Nếu duyệt sẽ gây bất mãn nội bộ!"
                bribe_offer_b = 0
            else:
                origin = "BRIBERY"
                official_reason = random.choice(bribe_reasons)
                combat_score = random.randint(20, 48)
                field_hours = random.randint(0, 8)
                bribe_offer_b = random.choice([25, 40, 60])
                clue = f"Báo cáo thành tích có dấu hiệu kê khống; phát hiện khoản 'tài trợ không rõ nguồn gốc' trị giá ~{bribe_offer_b} Tỷ."
                intel_report = f"CẢNH BÁO ĐÚT LÓT / CHẠY HÀM: Phát hiện giao dịch ngầm hối lộ ({bribe_offer_b} Tỷ) để mua tờ trình đề xuất từ nhóm quan liêu. Nếu duyệt sẽ làm suy đồi kỷ luật!"

            proposals.append(
                {
                    "id": f"PRM-{int(datetime.now().timestamp())}-{idx}-{s['stt']}",
                    "stt": s["stt"],
                    "unitId": s["unitId"],
                    "unitName": s["unitName"],
                    "fullName": s["fullName"],
                    "role": s["role"],
                    "hometown": s["hometown"],
                    "morale": s["morale"],
                    "oldRank": s["rank"],
                    "newRank": self._next_rank(s["rank"]),
                    "officialReason": official_reason,
                    "combatScore": combat_score,
                    "fieldHours": field_hours,
                    "clue": clue,
                    "intelReport": intel_report,
                    "trueOrigin": origin,
                    "bribeOfferB": bribe_offer_b,
                    "investigated": False,
                    "status": "PENDING",
                }
            )
        return proposals

    def apply_promotion_decision(
        self,
        stt: int,
        new_rank: str,
        true_origin: str,
        decision: str,
        sim_time: str,
    ) -> Dict:
        now = _now_str()
        with self._lock:
            row = self.conn.execute("SELECT * FROM soldiers WHERE stt = ?", (int(stt),)).fetchone()
            if not row:
                return {"error": "Soldier not found"}
            old_rank = row["rank"]
            unit_id = row["unit_id"]
            unit_name = row["unit_name"]
            full_name = row["full_name"]

            morale_delta = 0
            note = ""
            if decision == "APPROVE":
                new_diary = f"[{sim_time}] Được thăng quân hàm từ {old_rank} lên {new_rank}."
                self.conn.execute(
                    "UPDATE soldiers SET rank = ?, diary = ?, morale = MIN(100, morale + 10) WHERE stt = ?",
                    (new_rank, new_diary, int(stt)),
                )
                if true_origin == "MERIT":
                    morale_delta = 6
                    note = "Thăng cấp đúng thực lực — khích lệ sĩ khí toàn đơn vị."
                elif true_origin == "NEPOTISM":
                    morale_delta = -8
                    note = "Duyệt thăng cấp diện quen biết — chiến sĩ tuyến đầu bất mãn."
                else:
                    morale_delta = -12
                    note = "Duyệt thăng cấp có yếu tố đút lót — suy giảm nghiêm trọng kỷ luật & liêm chính!"
            else:
                if true_origin == "MERIT":
                    morale_delta = -5
                    note = "Từ chối nhầm quân nhân lập công thật — giảm động lực chiến đấu."
                elif true_origin == "NEPOTISM":
                    morale_delta = 4
                    note = "Bác bỏ đề xuất quen biết — giữ vững công bằng đơn vị."
                else:
                    morale_delta = 6
                    note = "Bác bỏ & xử lý kỷ luật chạy quân hàm — tăng uy tín chỉ huy!"

            if morale_delta != 0:
                self.conn.execute(
                    "UPDATE soldiers SET morale = MAX(25, MIN(100, morale + ?)) WHERE unit_id = ?",
                    (morale_delta, unit_id),
                )

            self.conn.execute(
                """
                INSERT INTO promotions (soldier_stt, full_name, unit_name, old_rank, new_rank, true_origin, decision, sim_time, note, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (int(stt), full_name, unit_name, old_rank, new_rank, true_origin, decision, sim_time, note, now),
            )
            self.conn.commit()
        return {
            "ok": True,
            "stt": int(stt),
            "fullName": full_name,
            "unitId": unit_id,
            "unitName": unit_name,
            "oldRank": old_rank,
            "newRank": new_rank if decision == "APPROVE" else old_rank,
            "trueOrigin": true_origin,
            "decision": decision,
            "moraleDelta": morale_delta,
            "note": note,
        }

    def list_promotion_history(self, limit: int = 30) -> List[Dict]:
        with self._lock:
            rows = self.conn.execute(
                "SELECT * FROM promotions ORDER BY id DESC LIMIT ?",
                (max(1, min(100, int(limit))),),
            ).fetchall()
        return [dict(r) for r in rows]

    def backup_rotating(self, backup_dir: Path, keep: int = 5, min_interval_s: float = 3600.0) -> Optional[Path]:
        """
        Writes a compact, consistent snapshot of the DB (VACUUM INTO) to backup_dir and keeps the newest `keep`.
        Uses its own connection so it can run in a background thread without blocking requests.
        Skipped when the newest backup is younger than `min_interval_s` (frequent restarts don't churn backups).
        """
        try:
            if not self.db_path.exists() or self.db_path.stat().st_size < 64 * 1024:
                return None  # brand-new / empty DB: nothing worth backing up
            backup_dir.mkdir(parents=True, exist_ok=True)
            existing = list(backup_dir.glob("stratcom_c2_*.db"))
            if existing and time.time() - max(p.stat().st_mtime for p in existing) < min_interval_s:
                return None
            target = backup_dir / f"stratcom_c2_{datetime.now().strftime('%Y%m%d_%H%M%S_%f')}.db"
            conn = sqlite3.connect(str(self.db_path), timeout=30)
            try:
                conn.execute("PRAGMA temp_store=MEMORY;")  # no temp files on the system drive
                conn.execute("VACUUM INTO ?", (str(target),))
            finally:
                conn.close()
            old = sorted(backup_dir.glob("stratcom_c2_*.db"), key=lambda p: p.name, reverse=True)
            for p in old[keep:]:
                p.unlink(missing_ok=True)
            log.info("DB backup written: %s", target)
            return target
        except Exception:
            log.exception("DB backup failed")
            return None

    def get_db_stats(self) -> Dict:
        with self._lock:
            s_cnt = self.conn.execute("SELECT COUNT(*) AS c FROM soldiers").fetchone()["c"]
            log_cnt = self.conn.execute("SELECT COUNT(*) AS c FROM battle_logs").fetchone()["c"]
            save_cnt = self.conn.execute("SELECT COUNT(*) AS c FROM save_slots").fetchone()["c"]
        size_b = 0
        for p in (self.db_path, self.db_path.with_name(self.db_path.name + "-wal")):
            if p.exists():
                size_b += p.stat().st_size
        size_kb = round(size_b / 1024.0, 1)
        return {
            "db_path": str(self.db_path),
            "size_kb": size_kb,
            "soldiers": int(s_cnt),
            "battle_logs": int(log_cnt),
            "save_slots": int(save_cnt),
        }
