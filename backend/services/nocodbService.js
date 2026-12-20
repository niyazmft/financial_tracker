const axios = require('axios');
const dns = require('dns');
const http = require('http');
const https = require('https');
const net = require('net');
const { URL } = require('url');
const env = require('../config/env');

const nocodbApiUrl = env.NOCODB.API_URL;
const nocodbApiToken = env.NOCODB.API_TOKEN;

const REQUEST_TIMEOUT_MS = Number.isFinite(env.NOCODB.TIMEOUT_MS) ? env.NOCODB.TIMEOUT_MS : 15000;
const RETRY_DELAY_MS = 200;
const resolveIp = env.NOCODB.RESOLVE_IP || '';

const headers = {
    'xc-token': nocodbApiToken,
    'accept': 'application/json'
};

// Connections are always pooled/reused. When NOCODB_RESOLVE_IP is set, the
// configured hostname is additionally pinned to that IP; otherwise standard DNS applies.
const buildAgentConfig = () => {
    const family = resolveIp ? net.isIP(resolveIp) : 0;
    const agentOptions = { keepAlive: true };

    if (family && nocodbApiUrl) {
        let hostname = null;
        try {
            hostname = new URL(nocodbApiUrl).hostname;
        } catch {
            hostname = null;
        }
        if (hostname) {
            agentOptions.lookup = (host, options, callback) => {
                if (typeof options === 'function') {
                    callback = options;
                    options = {};
                }
                if (host !== hostname) {
                    return dns.lookup(host, options, callback);
                }
                if (options && options.all) {
                    return callback(null, [{ address: resolveIp, family }]);
                }
                return callback(null, resolveIp, family);
            };
        }
    }

    return {
        httpAgent: new http.Agent(agentOptions),
        httpsAgent: new https.Agent(agentOptions)
    };
};

const agentConfig = buildAgentConfig();

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const isRetryableError = (error) => {
    if (!error) return false;
    if (['ECONNABORTED', 'ETIMEDOUT', 'ECONNRESET', 'ECONNREFUSED', 'ERR_NETWORK'].includes(error.code)) {
        return true;
    }
    const status = error.response && error.response.status;
    return typeof status === 'number' && status >= 500;
};

const getWithRetry = async (url, params) => {
    const request = () => axios.get(url, { headers, params, timeout: REQUEST_TIMEOUT_MS, ...agentConfig });
    try {
        return await request();
    } catch (error) {
        if (!isRetryableError(error)) {
            throw error;
        }
        await sleep(RETRY_DELAY_MS);
        return request();
    }
};

const getRecords = async (tableId, params) => {
    const url = `${nocodbApiUrl}/api/v2/tables/${tableId}/records`;
    const response = await getWithRetry(url, params);
    return response.data;
};

const getAllRecords = async (tableId, params = {}) => {
    const pageSize = params.limit || 1000;

    // Initial request to get first page and total count
    const initialResponse = await module.exports.getRecords(tableId, { ...params, limit: pageSize, offset: 0 });

    let allRecords = initialResponse?.list || [];
    const MAX_RECORDS = 50000; // Safety limit to prevent OOM / rate limiting
    const totalRows = Math.min(initialResponse?.pageInfo?.totalRows || allRecords.length, MAX_RECORDS);

    if (totalRows > pageSize) {
        const promises = [];
        for (let offset = pageSize; offset < totalRows; offset += pageSize) {
            promises.push(module.exports.getRecords(tableId, { ...params, limit: pageSize, offset }));
        }

        const responses = await Promise.all(promises);
        for (const res of responses) {
            allRecords = allRecords.concat(res.list || []);
        }
    }

    return allRecords;
};

const createRecord = async (tableId, data) => {
    const url = `${nocodbApiUrl}/api/v2/tables/${tableId}/records`;
    try {
        const response = await axios.post(url, data, { headers, timeout: REQUEST_TIMEOUT_MS, ...agentConfig });
        return response.data;
    } catch (error) {
        if (error.response) {
            console.error('NocoDB Create Error:', JSON.stringify(error.response.data, null, 2));
        }
        throw error;
    }
};

const updateRecord = async (tableId, data) => {
    const url = `${nocodbApiUrl}/api/v2/tables/${tableId}/records`;
    const response = await axios.patch(url, data, { headers, timeout: REQUEST_TIMEOUT_MS, ...agentConfig });
    return response.data;
};

const deleteRecord = async (tableId, recordId) => {
    const url = `${nocodbApiUrl}/api/v2/tables/${tableId}/records`;
    const response = await axios.delete(url, { headers, data: { Id: recordId }, timeout: REQUEST_TIMEOUT_MS, ...agentConfig });
    return response.data;
};

const getRecordById = async (tableId, recordId) => {
    const safeTableId = String(tableId ?? '');
    const safeRecordId = String(recordId ?? '');
    if (!/^[A-Za-z0-9_-]+$/.test(safeTableId) || !/^[A-Za-z0-9_-]+$/.test(safeRecordId)) {
        throw new Error('Invalid record identifier.');
    }
    // Both path segments are restricted to [A-Za-z0-9_-]+ above, so the URL
    // cannot be redirected away from the configured NocoDB API host.
    // codeql[js/request-forgery] identifiers validated above; host is the configured NocoDB API URL
    const url = `${nocodbApiUrl}/api/v2/tables/${safeTableId}/records/${safeRecordId}`;
    const response = await getWithRetry(url);
    return response.data;
};

module.exports = {
    getRecords,
    getAllRecords,
    createRecord,
    updateRecord,
    deleteRecord,
    getRecordById,
};
