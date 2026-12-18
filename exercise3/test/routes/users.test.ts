/* Unit tests for the User REST API - stage 1 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { build, API_PREFIX, USER_PREFIX } from '../vitest-helper.js';
import UserDBFactory from '../../src/lib/csvuserdatabase.js';
import bcrypt from 'bcrypt';
import type { FastifyInstance } from 'fastify';

const udb = 'testuserdatabase.csv';

let app: FastifyInstance;

beforeAll(async () => {
  app = await build();
});

afterAll(async () => {
  await app.close();
});

describe('Basic API Tests', () => {
  it('checks that the root route is up', async () => {
    const res = await app.inject({ method: 'GET', url: API_PREFIX });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ root: true });
  });
});

/*
 * Tests rely on vitest running tests within a file in declaration order.
 * We reset the DB first, create users, then test retrieval/update/deletion.
 */

// http://listofrandomnames.com
const users = [
  'Brinda Breau',
  'Stephania Sollers',
  'Kourtney Keels',
  'Tamatha Tiggs',
  'Melanie Montijo',
  'Roselyn Relf',
  'Eugenio Eppinger',
  'Racheal Reeves',
  'Tomeka Townsley',
  'Brittani Breeden',
  'Cuc Cavallo',
  'Santana Stolz',
  'Josiah Jerkins',
  'Jerrold Jolin',
  'Leigh Langner',
  'Sunday Shulman',
  'Aimee Asay',
  'Jessie Jun',
  'Gerard Gayhart',
  'Xiomara Xiong',
  'Tijuana Tsao',
  'Lucilla Longtin',
  'Madaline Mayson',
  'Charisse Casey',
  'Genia Goldfarb',
  'Doreatha Dampier',
  'Daniella Devoe',
  'Dyan Duquette',
  'Anne Allensworth',
  'Delena Dinan',
].map((fullname) => {
  const [first, last] = fullname.split(/\s+/);
  return {
    name: first.toLowerCase().charAt(0) + last.toLowerCase(),
    password: last.split('').reverse().join('').padEnd(8, '!'),
    fullname,
    id: -1,
  };
});

describe('Test User Database Deletion', () => {
  it('tests that the user database can be reset', async () => {
    const res = await app.inject({ method: 'DELETE', url: USER_PREFIX });
    expect(res.statusCode).toBe(200);
  });
});

describe('Test User Creation', () => {
  for (const user of users) {
    it(`tests that user ${user.name} can be created`, async () => {
      const res = await app.inject({
        method: 'POST',
        url: USER_PREFIX,
        payload: {
          name: user.name,
          password: user.password,
          fullname: user.fullname,
        },
      });
      expect(res.statusCode).toBe(201);
      expect(res.json()).toHaveProperty('id');
      user.id = res.json().id;
    });
  }

  it('tests that the Location header is set on creation', async () => {
    const res = await app.inject({
      method: 'POST',
      url: USER_PREFIX,
      payload: {
        name: 'locationtest',
        password: 'testpassword',
        fullname: 'Location Test',
      },
    });
    expect(res.statusCode).toBe(201);
    expect(res.headers['location']).toBeDefined();
    expect(res.headers['location']).toMatch(new RegExp(`${USER_PREFIX}/\\d+`));
  });

  it('tests that a user can be created without a fullname', async () => {
    const res = await app.inject({
      method: 'POST',
      url: USER_PREFIX,
      payload: { name: 'nofullname', password: 'longpassword' },
    });
    expect(res.statusCode).toBe(201);
    const id = res.json().id;
    const getRes = await app.inject({
      method: 'GET',
      url: `${USER_PREFIX}/${id}`,
    });
    expect(getRes.statusCode).toBe(200);
    expect(getRes.json().name).toBe('nofullname');
  });

  it('tests that attempts to create incomplete users are rejected', async () => {
    const res = await app.inject({
      method: 'POST',
      url: USER_PREFIX,
      payload: { fullname: 'Mr. NoName & NoPassword' },
    });
    expect(res.statusCode).toBe(400);
  });

  it('tests that attempts to create users w/o password are rejected', async () => {
    const res = await app.inject({
      method: 'POST',
      url: USER_PREFIX,
      payload: { fullname: 'Mrs. NoPassword', name: 'mrsnopassword' },
    });
    expect(res.statusCode).toBe(400);
  });
});

describe('Test Duplicate User Creation', () => {
  it("tests that existing users can't be created again with the same name", async () => {
    const res = await app.inject({
      method: 'POST',
      url: USER_PREFIX,
      payload: {
        name: users[0].name,
        password: users[0].password,
        fullname: users[0].fullname,
      },
    });
    expect(res.statusCode).toBe(409);
  });
});

describe('Test Post User Creation', () => {
  for (const user of users) {
    it(`tests that user ${user.name} can be retrieved`, async () => {
      const res = await app.inject({
        method: 'GET',
        url: `${USER_PREFIX}/${user.id}`,
      });
      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toMatch(/json/);
      const ruser = res.json();
      expect(ruser.name).toEqual(user.name);
      expect(ruser.fullname).toEqual(user.fullname);
      expect(ruser).not.toHaveProperty('password');
    });
  }

  it('tests that users can be listed', async () => {
    const res = await app.inject({ method: 'GET', url: USER_PREFIX });
    expect(res.statusCode).toBe(200);
    const { users: rusers } = res.json();
    for (const { name, id } of users) {
      expect(rusers).toContainEqual({ name, id });
    }
  });

  it('tests that a user can be deleted', async () => {
    const usera = users[0];
    const delRes = await app.inject({
      method: 'DELETE',
      url: `${USER_PREFIX}/${usera.id}`,
    });
    expect(delRes.statusCode).toBe(200);
    const getRes = await app.inject({
      method: 'GET',
      url: `${USER_PREFIX}/${usera.id}`,
    });
    expect(getRes.statusCode).toBe(404);
  });

  it("tests that a user's fullname and password can be updated", async () => {
    const userb = users[1];
    const putRes = await app.inject({
      method: 'PUT',
      url: `${USER_PREFIX}/${userb.id}`,
      payload: { fullname: 'Stephania Kellogg', password: 'new password' },
    });
    expect(putRes.statusCode).toBe(200);
    const getRes = await app.inject({
      method: 'GET',
      url: `${USER_PREFIX}/${userb.id}`,
    });
    expect(getRes.statusCode).toBe(200);
    const ruser = getRes.json();
    expect(ruser.fullname).toBe('Stephania Kellogg');
    userb.fullname = 'Stephania Kellogg';
    userb.password = 'new password';
  });

  it("tests that a user's name can be updated", async () => {
    const userc = users[2];
    const putRes = await app.inject({
      method: 'PUT',
      url: `${USER_PREFIX}/${userc.id}`,
      payload: { name: 'newkkeels' },
    });
    expect(putRes.statusCode).toBe(200);
    const getRes = await app.inject({
      method: 'GET',
      url: `${USER_PREFIX}/${userc.id}`,
    });
    expect(getRes.statusCode).toBe(200);
    expect(getRes.json().name).toBe('newkkeels');

    // the rename must show in the listing too, under the new name only
    const listRes = await app.inject({ method: 'GET', url: USER_PREFIX });
    expect(listRes.statusCode).toBe(200);
    const listed = listRes
      .json()
      .users.map(({ name }: { name: string }) => name);
    expect(listed).toContain('newkkeels');
    expect(listed).not.toContain('kkeels');

    // and it must survive a reload from the csv file
    const usersinfile = await UserDBFactory(udb);
    expect(usersinfile.byName.has('newkkeels')).toBeTruthy();
    expect(usersinfile.byName.has('kkeels')).toBeFalsy();

    userc.name = 'newkkeels';
  });

  it('tests that updating only fullname preserves the password', async () => {
    const userd = users[3];
    const oldPassword = userd.password;
    const putRes = await app.inject({
      method: 'PUT',
      url: `${USER_PREFIX}/${userd.id}`,
      payload: { fullname: 'Tamatha Updated' },
    });
    expect(putRes.statusCode).toBe(200);
    const usersinfile = await UserDBFactory(udb);
    const storeduser = usersinfile.getByName(userd.name);
    expect(await bcrypt.compare(oldPassword, storeduser.password)).toBeTruthy();
    userd.fullname = 'Tamatha Updated';
  });

  it('tests that updating only password preserves the fullname', async () => {
    const usere = users[4];
    const oldFullname = usere.fullname;
    const putRes = await app.inject({
      method: 'PUT',
      url: `${USER_PREFIX}/${usere.id}`,
      payload: { password: 'brandnewpassword' },
    });
    expect(putRes.statusCode).toBe(200);
    const getRes = await app.inject({
      method: 'GET',
      url: `${USER_PREFIX}/${usere.id}`,
    });
    expect(getRes.json().fullname).toBe(oldFullname);
    const usersinfile = await UserDBFactory(udb);
    const storeduser = usersinfile.getByName(usere.name);
    expect(
      await bcrypt.compare('brandnewpassword', storeduser.password),
    ).toBeTruthy();
    usere.password = 'brandnewpassword';
  });
});

describe('Test User Listing After Modifications', () => {
  // Build lookup by name, reflecting all mutations (rename, delete, extras).
  // Built inside the test, since the tests above mutate names as they go.
  const lookupByName = () => {
    const byName: Record<string, { name: string; fullname: string }> = {};
    users.forEach((user) => (byName[user.name] = user));
    byName['locationtest'] = {
      name: 'locationtest',
      fullname: 'Location Test',
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    byName['nofullname'] = { name: 'nofullname', fullname: undefined as any };
    return byName;
  };

  it('tests that the user list reflects all changes', async () => {
    const byName = lookupByName();
    const res = await app.inject({ method: 'GET', url: USER_PREFIX });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/json/);
    const { users: rusers } = res.json();
    const justName = ({ name }: { name: string }) => name;
    const have = new Set(rusers.map(justName));
    // Expected: original users minus deleted first, plus extras from earlier tests
    const shouldBe = new Set([
      ...users.slice(1).map(justName),
      'locationtest',
      'nofullname',
    ]);
    expect(have).toEqual(shouldBe);
    await Promise.all(
      rusers.map(async (ruser: { id: number; name: string }) => {
        const innerRes = await app.inject({
          method: 'GET',
          url: `${USER_PREFIX}/${ruser.id}`,
        });
        expect(innerRes.statusCode).toBe(200);
        expect(innerRes.headers['content-type']).toMatch(/json/);
        const { id, fullname } = innerRes.json();
        expect(id).toBe(ruser.id);
        const expected = byName[ruser.name]?.fullname;
        expect(fullname).toBe(expected);
      }),
    );
  });

  it('checks that all passwords are encrypted properly', async () => {
    const usersinfile = await UserDBFactory(udb);
    await Promise.all(
      users.slice(1).map(async (user) => {
        expect(usersinfile.byName.has(user.name)).toBeTruthy();
        const storeduser = usersinfile.getByName(user.name);
        expect(
          await bcrypt.compare(user.password, storeduser.password),
        ).toBeTruthy();
      }),
    );
  });
});

describe('Test Error Cases', () => {
  it('returns 404 for non-existent user', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `${USER_PREFIX}/99999`,
    });
    expect(res.statusCode).toBe(404);
  });

  it('returns 404 when deleting non-existent user', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: `${USER_PREFIX}/99999`,
    });
    expect(res.statusCode).toBe(404);
  });

  it('returns 404 when updating non-existent user', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: `${USER_PREFIX}/99999`,
      payload: { fullname: 'Nobody' },
    });
    expect(res.statusCode).toBe(404);
  });
});

describe('Test Schema Validation', () => {
  it('rejects creating a user with a password shorter than 8 characters', async () => {
    const res = await app.inject({
      method: 'POST',
      url: USER_PREFIX,
      payload: { name: 'shortpw', password: 'abc', fullname: 'Short PW' },
    });
    expect(res.statusCode).toBe(400);
  });

  it('rejects creating a user with an empty name', async () => {
    const res = await app.inject({
      method: 'POST',
      url: USER_PREFIX,
      payload: { name: '', password: 'longpassword', fullname: 'Empty Name' },
    });
    expect(res.statusCode).toBe(400);
  });

  it('rejects creating a user with additional properties', async () => {
    const res = await app.inject({
      method: 'POST',
      url: USER_PREFIX,
      payload: {
        name: 'extraprops',
        password: 'longpassword',
        fullname: 'Extra',
        admin: true,
      },
    });
    expect(res.statusCode).toBe(400);
  });

  it('rejects updating a user with additional properties', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: `${USER_PREFIX}/${users[5].id}`,
      payload: { fullname: 'Updated', admin: true },
    });
    expect(res.statusCode).toBe(400);
  });

  it('rejects a non-integer id on GET', async () => {
    const res = await app.inject({ method: 'GET', url: `${USER_PREFIX}/abc` });
    expect(res.statusCode).toBe(400);
  });

  it('rejects a non-integer id on DELETE', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: `${USER_PREFIX}/abc`,
    });
    expect(res.statusCode).toBe(400);
  });

  it('rejects a non-integer id on PUT', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: `${USER_PREFIX}/abc`,
      payload: { fullname: 'Nobody' },
    });
    expect(res.statusCode).toBe(400);
  });
});
