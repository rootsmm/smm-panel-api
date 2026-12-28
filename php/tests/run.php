<?php
// php php/tests/run.php   starts the practice panel and checks the client against it
require __DIR__ . '/../src/SmmApi.php';
use SmmApiV2\{SmmApi, SmmError, UnknownResult};

$mock = proc_open(['node', __DIR__ . '/../../mock/server.mjs', '8811'], [1 => ['pipe', 'w']], $pipes);
fgets($pipes[1]);
$down = stream_socket_server('tcp://127.0.0.1:8812'); // accepts and never answers
$check = function (bool $ok, string $what) use (&$failed) { echo $ok ? "ok   " : "FAIL ", $what, "\n"; $failed = $failed || !$ok; };
$error = function (callable $f): string { try { $f(); return 'none'; } catch (SmmError $e) { return $e::class . ': ' . $e->getMessage(); } };
try {
    $api = new SmmApi('http://127.0.0.1:8811/api/v2', 'test', pause: 0);
    $id = $api->add(1, 'https://www.instagram.com/p/abc', 100);
    $check($api->status($id)['status'] === 'Pending', 'order and status');
    $check($api->add(2, 'https://www.instagram.com/p/abc', comments: ['a', 'b', 'c', 'd', 'e']) > 0, 'comments go one per line');
    $check(count($api->services()) === 5 && $api->balance()['currency'] === 'USD', 'services and balance');
    $check($error(fn () => $api->add(99, 'https://x.co/a', 100)) === 'SmmApiV2\SmmError: Incorrect service ID', 'panel errors keep their text');
    $check(count($api->statuses(range(1, 250))) === 250, 'statuses go out 100 at a time');
    $check($api->cancel([$id])[0]['cancel'] === 1, 'cancel');
    $check(str_starts_with($error(fn () => (new SmmApi('http://127.0.0.1:8812/', 'test', timeout: 1))->add(1, 'https://x.co/a', 100)), 'SmmApiV2\UnknownResult'), 'no answer to an order is an unknown result');
    stream_set_blocking($down, false); $n = 0; while (@stream_socket_accept($down, 0)) $n++;
    $check($n === 1, 'and the order was sent once');
} finally { proc_terminate($mock); }
exit($failed ? 1 : 0);
