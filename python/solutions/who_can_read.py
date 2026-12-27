def predict(scenario) -> list[bool]:
    info = scenario.info()
    active = info["first_key"]  # the key that seals new records
    stored = {}                 # for each record: the key that seals the copy in storage
    copied = set()              # what the attacker copied, as pairs (record, key that seals it)
    stolen = set()              # the keys that the attacker copied

    for step in info["history"]:
        event = step["event"]
        if event == "rotate":
            active = step["key"]
        elif event in ("write", "reencrypt"):
            # Re-encrypting replaces the copy in storage. It cannot reach a copy that is gone.
            stored[step["record"]] = active
        elif event == "steal_key":
            stolen.add(step["key"])
        elif event == "copy_storage":
            copied.update(stored.items())
        # "delete_key" changes nothing for the attacker, who keeps its own copy of the key.

    # A record can be read when one copy and the key of that same copy were both taken.
    return [any((record, key) in copied for key in stolen) for record in info["records"]]
