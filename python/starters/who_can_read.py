def predict(scenario) -> list[bool]:
    info = scenario.info()
    active = info["first_key"]  # the key that seals new records
    stored = {}                 # for each record: the key that seals the copy in storage

    for number, step in enumerate(info["history"], 1):
        event = step["event"]
        print(number, step)
        if event == "rotate":
            active = step["key"]
        elif event == "write":
            stored[step["record"]] = active
        # TODO: also handle "reencrypt", "steal_key", "copy_storage" and "delete_key".
        # What does the attacker hold after each of them?

    # One answer for each record, in this order: True if the attacker can read it.
    # For now this says that nothing can be read.
    return [False for record in info["records"]]
