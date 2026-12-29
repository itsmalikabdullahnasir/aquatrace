"""Check the access rules against the real database. Everything is rolled back."""
import psycopg
import pytest
from connect import connect


@pytest.fixture
def db():
    with connect() as c:
        c.execute("insert into admins values ('test-admin')")
        be(c, "test-a")
        c.execute(
            "insert into wells (owner_id, name, district, lon, lat) values ('test-a', 'Well A', 'okara', 73.45, 30.81)"
        )
        yield c
        c.rollback()


def be(c, user):
    c.execute("reset role")
    c.execute("select set_config('app.user_id', %s, true)", [user])
    c.execute("set local role app_user")


def refused(c, sql, *args):
    with pytest.raises(psycopg.Error), c.transaction():
        c.execute(sql, args)


def well(c):
    return c.execute("select id from wells where name = 'Well A'").fetchone()[0]


def test_owner_sees_only_their_wells(db):
    assert db.execute("select count(*) from wells where owner_id = 'test-a'").fetchone()[0] == 1
    be(db, "test-b")
    assert db.execute("select count(*) from wells").fetchone()[0] == 0
    be(db, "")
    assert db.execute("select count(*) from wells").fetchone()[0] == 0


def test_cannot_add_for_someone_else_or_as_example(db):
    add = "insert into wells (owner_id, name, district, lon, lat, is_example) values (%s, 'x', 'okara', 73, 30, %s)"
    refused(db, add, "test-b", False)
    refused(db, add, "test-a", True)


def test_public_position_is_moved(db):
    row = db.execute("select lon, lat, public_lon, public_lat from wells where name = 'Well A'").fetchone()
    km = (((row[0] - row[2]) * 95.6) ** 2 + ((row[1] - row[3]) * 110.57) ** 2) ** 0.5
    assert 0.45 < km < 1.05
    cols = [d.name for d in db.execute("select * from public_wells limit 0").description]
    assert not {"owner_id", "name", "photo", "public_lon"} & set(cols)


def test_another_person_cannot_add_readings(db):
    w = well(db)
    be(db, "test-b")
    refused(db, "insert into levels (well_id, measured_on, level_ft) values (%s, '2025-01-01', 60)", w)


def test_big_jump_is_marked_and_hidden(db):
    w = well(db)
    add = "insert into levels (well_id, measured_on, level_ft) values (%s, %s, %s) returning needs_check"
    assert db.execute(add, [w, "2025-01-01", 60]).fetchone()[0] is False
    assert db.execute(add, [w, "2025-06-01", 140]).fetchone()[0] is True
    assert db.execute(add, [w, "2025-06-10", 62]).fetchone()[0] is False
    assert float(db.execute("select level_ft from public_wells where id = %s", [w]).fetchone()[0]) == 62


def test_only_an_admin_verifies_and_only_lab_reports(db):
    w = well(db)
    add = "insert into quality (well_id, tested_on, tds, method, verified) values (%s, '2025-01-01', 900, %s, true) returning id, verified"
    lab, verified = db.execute(add, [w, "lab"]).fetchone()
    kit, _ = db.execute(add, [w, "kit"]).fetchone()
    assert verified is False
    be(db, "test-admin")
    done = "update quality set verified = true where id = %s returning verified"
    assert db.execute(done, [lab]).fetchone()[0] is True
    assert db.execute(done, [kit]).fetchone()[0] is False


def test_nobody_can_make_themselves_admin(db):
    refused(db, "insert into admins values ('test-a')")
    refused(db, "select * from admins")
    refused(db, "select * from neon_auth.user")
