'use strict';

function isClaimsObject(claims) {
  return claims !== null && typeof claims === 'object' && !Array.isArray(claims);
}

function hasPositiveIntegerClaim(claims, key) {
  return Number.isSafeInteger(claims[key]) && claims[key] > 0;
}

function hasClaim(claims, key) {
  return Object.prototype.hasOwnProperty.call(claims, key);
}

function isAdminSessionClaims(claims) {
  return isClaimsObject(claims) &&
    hasPositiveIntegerClaim(claims, 'adminId') &&
    !hasClaim(claims, 'customerId') &&
    claims.tokenType === undefined;
}

function isCustomerSessionClaims(claims) {
  return isClaimsObject(claims) &&
    hasPositiveIntegerClaim(claims, 'customerId') &&
    !hasClaim(claims, 'adminId') &&
    claims.tokenType === undefined;
}

module.exports = { isAdminSessionClaims, isCustomerSessionClaims };
