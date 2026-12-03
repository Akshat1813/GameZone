import "./GamingExperience.css";
function GamingExperience() {
  const experiences = [
    {
      number: "01",
      title: "PS5 GAMING",
      description:
        "Experience next-generation gaming with immersive graphics and exciting gameplay.",
      image:
        "https://images.unsplash.com/photo-1593305841991-05c297ba4575?auto=format&fit=crop&w=900&q=85",
    },
    {
      number: "02",
      title: "PS4 GAMING",
      description:
        "Jump into your favourite games and enjoy an incredible console experience.",
      image:
        "https://images.unsplash.com/photo-1603481546238-487240415921?auto=format&fit=crop&w=900&q=85",
    },
    {
      number: "03",
      title: "PLAY TOGETHER",
      description:
        "Bring your friends, compete against each other and make every match memorable.",
      image:
        "https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=900&q=85",
    },
  ];

  return (
    <section className="gaming-experience-section">
      <div className="gaming-experience-heading">
        <div>
          <span className="eyebrow">MORE THAN JUST GAMING</span>
          <h2>
            ENTER THE <span>GAMEZONE.</span>
          </h2>
          <p>
            Pick your console, choose your game and get ready
            for an unforgettable gaming session.
          </p>
        </div>

        <a href="/book" className="primary-button">
          Book Your Station <span>↗</span>
        </a>
      </div>

      <div className="gaming-experience-grid">
        {experiences.map((experience) => (
          <article
            className="gaming-experience-card"
            key={experience.number}
          >
            <div className="gaming-experience-image">
              <img
                src={experience.image}
                alt={experience.title}
                loading="lazy"
              />
              <span>{experience.number}</span>
            </div>

            <div className="gaming-experience-card-content">
              <h3>{experience.title}</h3>
              <p>{experience.description}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export default GamingExperience;
