'use strict';

// While zerod is unreachable every API request fails with the same RPCError;
// log each message once per interval, as one line, with a count of the repeats.
var RPC_LOG_INTERVAL = 60000;
var rpcLogged = {};

function Common(options) {
  this.log = options.log;
}

Common.prototype.notReady = function (err, res, p) {
  res.status(503).send('Server not yet ready. Sync Percentage:' + p);
};

Common.prototype._logRPCError = function (err) {
  var now = Date.now();
  var entry = rpcLogged[err.message];
  if (entry && now - entry.time < RPC_LOG_INTERVAL) {
    entry.repeats++;
    return;
  }
  var repeats = entry ? entry.repeats : 0;
  if (Object.keys(rpcLogged).length > 100) {
    rpcLogged = {};
  }
  rpcLogged[err.message] = {time: now, repeats: 0};
  this.log.error('RPCError: ' + err.message +
    (repeats ? ' (repeated ' + repeats + ' times since last logged)' : ''));
};

Common.prototype.handleErrors = function (err, res) {
  if (err) {
    if (err.code)  {
      var message = err.message;
      // zerod gives -25 with no reason when the transaction conflicts with one in its mempool
      if (err.code === -25 && !message) {
        message = 'Transaction rejected: it conflicts with a transaction already in the mempool';
      }
      res.status(400).send(message + '. Code:' + err.code);
    } else {
      if (err.name === 'RPCError') {
        this._logRPCError(err);
      } else {
        this.log.error(err.stack);
      }
      res.status(503).send(err.message);
    }
  } else {
    res.status(404).send('Not found');
  }
};

module.exports = Common;
