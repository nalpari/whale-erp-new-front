import assert from "node:assert/strict";
import { test } from "node:test";
import { createSaveLine, type LineResult } from "./save-line.ts";

/** 손으로 끝내는 저장 - 불린 updatedAt 을 sent 에 남긴다 */
function server() {
  const sent: string[] = [];
  const ends: ((result: LineResult) => void)[] = [];
  const call = (updatedAt: string) => {
    sent.push(updatedAt);
    return new Promise<LineResult>((resolve) => ends.push(resolve));
  };
  return { sent, ends, call };
}
const tick = () => new Promise((resolve) => setTimeout(resolve));
const ok = (updatedAt: string | null): LineResult => ({ ok: true, updatedAt });

test("이어서 한 저장은 앞 저장이 끝난 뒤, 앞 저장이 받은 값으로 보낸다", async () => {
  const { sent, ends, call } = server();
  const line = createSaveLine("v1");
  const works = [line.run(call), line.run(call)];
  await tick();
  assert.deepEqual(sent, ["v1"]);
  ends[0](ok("v2"));
  await tick();
  assert.deepEqual(sent, ["v1", "v2"]);
  ends[1](ok("v3"));
  assert.deepEqual((await Promise.all(works)).map((w) => w.dropped), [0, 0]);
});

test("앞 저장이 실패하면 줄 선 것은 보내지 않고 그 수를 알린다 - 줄이 비면 다시 보낸다", async () => {
  const { sent, ends, call } = server();
  const line = createSaveLine("v1");
  const works = [line.run(call), line.run(call), line.run(call)];
  await tick();
  ends[0]({ ok: false });
  const [first, ...rest] = await Promise.all(works);
  assert.equal(first.dropped, 2);
  assert.deepEqual(rest, [{ result: null, dropped: 0 }, { result: null, dropped: 0 }]);
  assert.equal(sent.length, 1);
  const again = line.run(call);
  await tick();
  ends[1](ok("v2"));
  assert.equal((await again).result?.ok, true);
});

test("새로 받은 트리의 값은 줄 선 저장이 없을 때만 쓴다. 삭제(null)는 값을 바꾸지 않는다", async () => {
  const { sent, ends, call } = server();
  const line = createSaveLine("v1");
  line.sync("v2");
  const first = line.run(call);
  await tick();
  ends[0](ok("v3"));
  line.sync("옛 값");
  await first;
  const removed = line.run(call);
  await tick();
  ends[1](ok(null));
  await removed;
  void line.run(call);
  await tick();
  assert.deepEqual(sent, ["v2", "v3", "v3"]);
  assert.equal(line.current(), "v3");
});

test("저장이 던져도 줄이 막히지 않는다", async () => {
  const line = createSaveLine("v1");
  await assert.rejects(line.run(() => Promise.reject(new Error("끊김"))));
  assert.equal((await line.run(async () => ok("v2"))).result?.ok, true);
});
