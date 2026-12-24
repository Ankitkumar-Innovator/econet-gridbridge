
const phase = document.getElementById("phase");
const grid = document.getElementById("grid");
const battery = document.getElementById("battery");
const capacity = document.getElementById("capacity");
const load = document.getElementById("load");
const water = document.getElementById("water");
const noise = document.getElementById("noise");
const status = document.getElementById("status");
const alertBox = document.getElementById("alert");

let data = {
    "Hall 1": {
        grid: 40,
        battery: 20,
        load: 50,
        noise: 55,
        water: "Low"
    },
    "Hall 2": {
        grid: 70,
        battery: 30,
        load: 80,
        noise: 65,
        water: "High"
    }
};

function updatePlanner() {
    const hall = data[phase.value];
    const total = hall.grid + hall.battery;

    grid.textContent = hall.grid + " MW";
    battery.textContent = hall.battery + " MW";
    capacity.textContent = total + " MW";
    load.textContent = hall.load + " MW";
    noise.textContent = hall.noise + " dB";
    water.textContent = hall.water;

    if (hall.load > total || hall.noise > 60) {
        status.textContent = "Warning - Phase Not Ready";
        status.style.color = "red";

        alertBox.textContent =
            "Power overload or permit limit exceeded!";
    } else {
        status.textContent = "Phase Ready";
        status.style.color = "green";

        alertBox.textContent = "All limits are within range.";
    }
}

phase.addEventListener("change", updatePlanner);

document.getElementById("fallback").addEventListener("click", function () {
    const hall = data[phase.value];

    // Shift non-urgent AI load
    hall.load = hall.load - 10;

    // Switch to quieter cooling mode
    hall.noise = 55;
    hall.water = "Low";

    updatePlanner();
});

document.getElementById("submit").addEventListener("click", function () {
    const hall = data[phase.value];

    if (hall.load > hall.grid + hall.battery || hall.noise > 60) {
        alert("Resolve the alert before submitting!");
        return;
    }

    const request = {
        phase: phase.value,
        grid: hall.grid,
        battery: hall.battery,
        load: hall.load,
        noise: hall.noise,
        water: hall.water,
        status: "Pending"
    };

    try {
        localStorage.setItem(
            "gridbridge_phase_request",
            JSON.stringify(request)
        );

        alert("Phase request submitted to Utility!");
    } catch (error) {
        alert("Browser storage unavailable. Please try again.");
    }
});

updatePlanner();
