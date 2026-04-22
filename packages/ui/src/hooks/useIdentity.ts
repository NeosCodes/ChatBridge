import { useState, useEffect } from "react";
import { type Identity } from "@bridgechat/crypto";
import { generateFingerprint } from "@bridgechat/crypto";
import { loadOrCreateIdentity, saveIdentity } from "@bridgechat/app";

export function useIdentity() {
    const [identity, setIdentity] = useState<Identity | null>(null);
    const [fingerprint, setFingerprint] = useState<string>("");

    useEffect(() => {
        const id = loadOrCreateIdentity();
        setIdentity(id);
        setFingerprint(generateFingerprint(id.publicKey).display);
    }, []);

    function updateDisplayName(name: string): void {
        if (!identity) return;
        const updated = { ...identity, displayName: name };
        saveIdentity(updated);
        setIdentity(updated);
    }

    return { identity, fingerprint, updateDisplayName };
}
